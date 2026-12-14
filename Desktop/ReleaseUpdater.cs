using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace FastFinance;

internal sealed class ReleaseUpdater(string localFolder)
{
	internal sealed record UpdateStatus(string State, bool Connected, string? Version = null, string? Repository = null);
	internal sealed record ReleaseAsset(string Repository, Version Version, long Id, long Size, string Digest, string? Commit = null)
	{
		public string FileName => $"FAST-Finance-Setup-{Version.ToString(3)}-x64.exe";
	}

	private static readonly string[] Repositories = ["Shahi-Rep/fastfinance", "Shahi-Rep/4AI"];
	private static readonly Version InstalledVersion = typeof(ReleaseUpdater).Assembly.GetName().Version!;
	private const long MaxInstallerSize = 250 * 1024 * 1024;
	private const string InstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\FastFinanceSheets";
	private static readonly HttpClient GitHub = new(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
	{
		Timeout = TimeSpan.FromSeconds(25)
	};
	private readonly SemaphoreSlim operation = new(1, 1);
	private readonly string tokenFile = Path.Combine(localFolder, "ReleaseAccess.dat");
	private readonly string updateDirectory = Path.Combine(localFolder, "Updates");
	private readonly string statusFile = Path.Combine(localFolder, "UpdateStatus.txt");
	private ReleaseAsset? candidate;
	private ReleaseAsset? downloaded;

	public async Task<UpdateStatus> CheckAsync(CancellationToken cancellation)
	{
		await operation.WaitAsync(cancellation);
		try
		{
			string? token = ReadToken();
			var feeds = await Task.WhenAll(Repositories.Select(repo => LookupAsync(repo, token, cancellation)));
			var latest = feeds.Select(feed => feed.Asset).OfType<ReleaseAsset>()
				.OrderByDescending(release => release.Version).FirstOrDefault();
			if (latest != null && latest.Version > InstalledVersion)
			{
				candidate = latest;
				return new(downloaded == candidate ? "ready" : "available", token != null,
					latest.Version.ToString(3), latest.Repository);
			}
			candidate = null;
			downloaded = null;
			if (feeds.Any(feed => feed.ReceivedRelease))
				return new(latest == null ? "noInstaller" : "current", token != null);
			if (feeds.Any(feed => feed.NeedsAccess))
				return new("connect", token != null);
			return new("unavailable", token != null);
		}
		finally { operation.Release(); }
	}

	public async Task SetTokenAsync(string token, CancellationToken cancellation)
	{
		await operation.WaitAsync(cancellation);
		try
		{
			if (token.Length == 0) File.Delete(tokenFile);
			else
			{
				if (!ValidToken(token)) throw new InvalidOperationException("Enter a fine-grained GitHub access token.");
				Directory.CreateDirectory(localFolder);
				byte[] clear = Encoding.UTF8.GetBytes(token);
				byte[] encrypted;
				try { encrypted = ProtectedData.Protect(clear, null, DataProtectionScope.CurrentUser); }
				finally { CryptographicOperations.ZeroMemory(clear); }
				string temp = tokenFile + "." + Guid.NewGuid().ToString("N");
				try
				{
					await File.WriteAllBytesAsync(temp, encrypted, cancellation);
					File.Move(temp, tokenFile, overwrite: true);
				}
				finally { File.Delete(temp); }
			}
			candidate = null;
			downloaded = null;
		}
		finally { operation.Release(); }
	}

	public async Task<UpdateStatus> DownloadAsync(Action<int> progress, CancellationToken cancellation)
	{
		await operation.WaitAsync(cancellation);
		try
		{
			var release = candidate ?? throw new InvalidOperationException("Check for an update before downloading.");
			using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
			timeout.CancelAfter(TimeSpan.FromMinutes(8));
			string? token = ReadToken();
			string path = InstallerPath(release);
			Directory.CreateDirectory(updateDirectory);
			if (!await IsCachedAsync(path, release, timeout.Token))
				await DownloadInstallerAsync(release, token, path, progress, timeout.Token);
			downloaded = release;
			progress(100);
			return new("ready", token != null, release.Version.ToString(3), release.Repository);
		}
		finally { operation.Release(); }
	}

	public async Task StartInstallerAsync(CancellationToken cancellation)
	{
		await operation.WaitAsync(cancellation);
		try
		{
			var release = downloaded ?? throw new InvalidOperationException("Download the update before restarting.");
			using var currentUser = RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry64);
			using var registration = currentUser.OpenSubKey(InstallKey);
			string? installLocation = registration?.GetValue("InstallLocation") as string;
			if (string.IsNullOrWhiteSpace(installLocation) ||
				!string.Equals(Path.TrimEndingDirectorySeparator(Path.GetFullPath(installLocation)),
					Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory), StringComparison.OrdinalIgnoreCase))
				throw new InvalidOperationException("Use the Windows installer to update this copy of FAST Finance.");

			string path = InstallerPath(release);
			// Hold a read handle through launch to keep the verified file in place.
			using var file = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read);
			if (!await MatchesAsync(file, release, cancellation))
			{
				downloaded = null;
				throw new InvalidOperationException("The downloaded installer changed. Download the update again.");
			}
			File.Delete(statusFile);
			var launch = new ProcessStartInfo(path) { WorkingDirectory = updateDirectory, UseShellExecute = false };
			launch.ArgumentList.Add("/S");
			launch.ArgumentList.Add("/FASTUPDATE=" + Environment.ProcessId);
			using var process = Process.Start(launch) ?? throw new InvalidOperationException("Windows could not start the installer.");
		}
		finally { operation.Release(); }
	}

	public bool TakeInstallFailure()
	{
		if (!File.Exists(statusFile)) return false;
		File.Delete(statusFile);
		return true;
	}

	private string InstallerPath(ReleaseAsset release) => Path.Combine(updateDirectory, release.FileName);
	private static bool ValidToken(string token) => Regex.IsMatch(token, @"\Agithub_pat_[A-Za-z0-9_]{20,240}\z", RegexOptions.CultureInvariant);

	private string? ReadToken()
	{
		try
		{
			if (!File.Exists(tokenFile) || new FileInfo(tokenFile).Length > 4096) return null;
			byte[] bytes = ProtectedData.Unprotect(File.ReadAllBytes(tokenFile), null, DataProtectionScope.CurrentUser);
			try
			{
				string token = Encoding.UTF8.GetString(bytes);
				return ValidToken(token) ? token : null;
			}
			finally { CryptographicOperations.ZeroMemory(bytes); }
		}
		catch (Exception error) when (error is CryptographicException or IOException or UnauthorizedAccessException) { return null; }
	}

	private static async Task<(ReleaseAsset? Asset, bool ReceivedRelease, bool NeedsAccess)> LookupAsync(
		string repository, string? token, CancellationToken cancellation)
	{
		using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
		timeout.CancelAfter(TimeSpan.FromSeconds(25));
		try
		{
			using var request = ApiRequest(repository, "releases/latest", "application/vnd.github+json", token);
			using var response = await GitHub.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
			if (response.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
				return (null, false, true);
			if (!response.IsSuccessStatusCode) return (null, false, false);
			using var content = await response.Content.ReadAsStreamAsync(timeout.Token);
			using var json = await JsonDocument.ParseAsync(content, cancellationToken: timeout.Token);
			return (ParseRelease(repository, json.RootElement), true, false);
		}
		catch (Exception error) when (error is HttpRequestException or IOException or JsonException ||
			error is OperationCanceledException && !cancellation.IsCancellationRequested)
		{
			return (null, false, false);
		}
	}

	internal static ReleaseAsset? ParseRelease(string repository, JsonElement release)
	{
		if (release.ValueKind != JsonValueKind.Object || !Repositories.Contains(repository, StringComparer.Ordinal) ||
			!release.TryGetProperty("draft", out var draft) || draft.ValueKind != JsonValueKind.False ||
			!release.TryGetProperty("prerelease", out var preview) || preview.ValueKind != JsonValueKind.False ||
			!release.TryGetProperty("tag_name", out var tag) || tag.ValueKind != JsonValueKind.String ||
			!release.TryGetProperty("assets", out var assets) || assets.ValueKind != JsonValueKind.Array) return null;

		string versionName = tag.GetString()!;
		if (versionName.StartsWith('v')) versionName = versionName[1..];
		if (!Version.TryParse(versionName, out var version) || version.Build < 0 || version.Revision >= 0 ||
			version.ToString(3) != versionName) return null;
		string fileName = $"FAST-Finance-Setup-{versionName}-x64.exe";
		foreach (var asset in assets.EnumerateArray())
		{
			if (asset.ValueKind != JsonValueKind.Object || !asset.TryGetProperty("name", out var name) || name.ValueKind != JsonValueKind.String || name.GetString() != fileName ||
				!asset.TryGetProperty("state", out var state) || state.ValueKind != JsonValueKind.String || state.GetString() != "uploaded" ||
				!asset.TryGetProperty("id", out var id) || id.ValueKind != JsonValueKind.Number || !id.TryGetInt64(out long number) || number <= 0 ||
				!asset.TryGetProperty("size", out var size) || size.ValueKind != JsonValueKind.Number || !size.TryGetInt64(out long length) ||
				length <= 0 || length > MaxInstallerSize || !asset.TryGetProperty("digest", out var digest) ||
				digest.ValueKind != JsonValueKind.String) continue;
			string hash = digest.GetString()!;
			if (Regex.IsMatch(hash, @"\Asha256:[a-fA-F0-9]{64}\z", RegexOptions.CultureInvariant))
				return new(repository, version, number, length, hash[7..]);
		}
		return ReadRepositoryInstaller(repository, version, release);
	}

	private static ReleaseAsset? ReadRepositoryInstaller(string repository, Version version, JsonElement release)
	{
		if (!release.TryGetProperty("body", out var body) || body.ValueKind != JsonValueKind.String) return null;
		// A release can pin the installer to a repository commit when binary
		// attachment uploads are unavailable. Its path is fixed by the app.
		var manifest = Regex.Match(body.GetString()!,
			@"^<!-- fast-finance-installer commit=(?<commit>[a-f0-9]{40}|[a-f0-9]{64}) size=(?<size>[1-9][0-9]{0,8}) sha256=(?<hash>[a-f0-9]{64}) -->\r?$",
			RegexOptions.CultureInvariant | RegexOptions.Multiline);
		if (!manifest.Success || !long.TryParse(manifest.Groups["size"].Value, out var size) || size > 100 * 1024 * 1024) return null;
		return new(repository, version, 0, size, manifest.Groups["hash"].Value, manifest.Groups["commit"].Value);
	}

	private static HttpRequestMessage ApiRequest(string repository, string endpoint, string accept, string? token)
	{
		var request = new HttpRequestMessage(HttpMethod.Get, $"https://api.github.com/repos/{repository}/{endpoint}");
		request.Headers.Accept.ParseAdd(accept);
		request.Headers.UserAgent.ParseAdd("FAST-Finance/" + InstalledVersion.ToString(3));
		request.Headers.Add("X-GitHub-Api-Version", "2022-11-28");
		if (token != null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
		return request;
	}

	internal static bool AssetRedirect(Uri uri) => uri.IsAbsoluteUri && uri.Scheme == "https" && uri.IsDefaultPort &&
		uri.UserInfo.Length == 0 && uri.Host is "release-assets.githubusercontent.com" or "objects.githubusercontent.com" or
		"github-releases.githubusercontent.com" or "raw.githubusercontent.com";

	private static async Task<HttpResponseMessage> OpenInstallerAsync(ReleaseAsset release, string? token, CancellationToken cancellation)
	{
		using var request = release.Commit == null
			? ApiRequest(release.Repository, $"releases/assets/{release.Id}", "application/octet-stream", token)
			: ApiRequest(release.Repository, $"contents/Windows/{release.FileName}?ref={release.Commit}", "application/vnd.github.raw+json", token);
		var response = await GitHub.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellation);
		if (response.StatusCode is not (HttpStatusCode.Redirect or HttpStatusCode.TemporaryRedirect)) return response;
		using (response)
		{
			var location = response.Headers.Location;
			if (location == null || !AssetRedirect(location))
				throw new InvalidOperationException("GitHub returned an unsupported installer address.");
			// The temporary GitHub download URL is pre-authorized. Keep the token on api.github.com.
			return await GitHub.GetAsync(location, HttpCompletionOption.ResponseHeadersRead, cancellation);
		}
	}

	private static async Task DownloadInstallerAsync(ReleaseAsset release, string? token, string path,
		Action<int> progress, CancellationToken cancellation)
	{
		string temp = path + "." + Guid.NewGuid().ToString("N") + ".part";
		try
		{
			using var response = await OpenInstallerAsync(release, token, cancellation);
			if (!response.IsSuccessStatusCode) throw new InvalidOperationException("GitHub could not download this installer. Check release access and retry.");
			if (response.Content.Headers.ContentLength is long length && length != release.Size)
				throw new InvalidOperationException("The installer size did not match the GitHub release.");
			using var stream = await response.Content.ReadAsStreamAsync(cancellation);
			using (var file = new FileStream(temp, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None, 65536, useAsync: true))
			{
				var buffer = new byte[65536];
				long received = 0;
				int shown = 0;
				int read;
				while ((read = await stream.ReadAsync(buffer, cancellation)) > 0)
				{
					received += read;
					if (received > release.Size) throw new InvalidOperationException("The downloaded installer exceeded its listed size.");
					await file.WriteAsync(buffer.AsMemory(0, read), cancellation);
					int percent = (int)(received * 99 / release.Size);
					if (percent > shown) progress(shown = percent);
				}
				file.Position = 0;
				if (!await MatchesAsync(file, release, cancellation))
					throw new InvalidOperationException("The installer failed the release checksum check.");
			}
			File.Move(temp, path, overwrite: true);
		}
		finally { File.Delete(temp); }
	}

	private static async Task<bool> IsCachedAsync(string path, ReleaseAsset release, CancellationToken cancellation)
	{
		if (!File.Exists(path)) return false;
		using var file = File.OpenRead(path);
		return await MatchesAsync(file, release, cancellation);
	}

	internal static async Task<bool> MatchesAsync(Stream file, ReleaseAsset release, CancellationToken cancellation) =>
		file.Length == release.Size && CryptographicOperations.FixedTimeEquals(
			await SHA256.HashDataAsync(file, cancellation), Convert.FromHexString(release.Digest));
}
