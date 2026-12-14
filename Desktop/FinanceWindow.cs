using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace FastFinance;

internal sealed partial class FinanceWindow : Form
{
	private sealed class UserMessage : Exception
	{
		public UserMessage(string message)
			: base(message)
		{
		}
	}

	private sealed record RememberedAccess(string Endpoint, string UserId, string Credential, long Expires, string? Email = null, bool? AutoResume = null);

	private const string AppOrigin = "https://fastfinance.local";

	private const string WebViewDownload = "https://developer.microsoft.com/microsoft-edge/webview2/";

	private static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web);

	private static readonly string LocalFolder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FAST Finance");

	private static readonly HttpClient Client = new HttpClient(new HttpClientHandler
	{
		AllowAutoRedirect = false,
		UseCookies = false,
		AutomaticDecompression = DecompressionMethods.All
	})
	{
		Timeout = TimeSpan.FromSeconds(55L)
	};

	private readonly WebView2 view = new WebView2
	{
		Dock = DockStyle.Fill
	};

	private readonly string webFolder = Path.Combine(AppContext.BaseDirectory, "Web");

	private readonly CancellationTokenSource lifetime = new CancellationTokenSource();
	private readonly ReleaseUpdater updater = new(LocalFolder);

	private bool loading = true;

	private static readonly string RememberedFile = Path.Combine(LocalFolder, "RememberedAccess.dat");

	private const int RememberedFileLimit = 512 * 1024;
	private static readonly Mutex RememberedLock = new(false, @"Local\FAST Finance Remembered Access " + WindowsIdentity.GetCurrent().User?.Value);

	public FinanceWindow()
	{
		Text = "FAST Finance";
		base.Size = new Size(1360, 900);
		MinimumSize = new Size(820, 600);
		base.StartPosition = FormStartPosition.CenterScreen;
		BackColor = Color.FromArgb(239, 244, 248);
		base.AutoScaleMode = AutoScaleMode.Dpi;
		base.FormBorderStyle = FormBorderStyle.Sizable;
		base.ControlBox = true;
		base.MaximizeBox = true;
		base.MinimizeBox = true;
		string text = Path.Combine(AppContext.BaseDirectory, "FAST Finance Green.ico");
		if (File.Exists(text))
		{
			base.Icon = new Icon(text);
		}
		base.Controls.Add(view);
		base.Shown += async delegate
		{
			await StartAsync();
		};
	}

	private async Task StartAsync()
	{
		_ = 1;
		try
		{
			CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(LocalFolder, "WebView2"));
			await view.EnsureCoreWebView2Async(environment);
			CoreWebView2 coreWebView = view.CoreWebView2;
			coreWebView.SetVirtualHostNameToFolderMapping("fastfinance.local", webFolder, CoreWebView2HostResourceAccessKind.DenyCors);
			coreWebView.Settings.AreDevToolsEnabled = false;
			coreWebView.Settings.AreDefaultContextMenusEnabled = false;
			coreWebView.Settings.AreBrowserAcceleratorKeysEnabled = false;
			coreWebView.Settings.IsStatusBarEnabled = false;
			coreWebView.Settings.IsZoomControlEnabled = false;
			coreWebView.Settings.IsPasswordAutosaveEnabled = false;
			coreWebView.Settings.IsGeneralAutofillEnabled = false;
			coreWebView.Settings.IsSwipeNavigationEnabled = false;
			coreWebView.NewWindowRequested += delegate(object? _, CoreWebView2NewWindowRequestedEventArgs e)
			{
				e.Handled = true;
			};
			coreWebView.PermissionRequested += delegate(object? _, CoreWebView2PermissionRequestedEventArgs e)
			{
				e.State = CoreWebView2PermissionState.Deny;
			};
			coreWebView.DownloadStarting += delegate(object? _, CoreWebView2DownloadStartingEventArgs e)
			{
				e.Cancel = true;
			};
			coreWebView.NavigationStarting += delegate(object? _, CoreWebView2NavigationStartingEventArgs e)
			{
				e.Cancel = e.Uri != "https://fastfinance.local/index.html";
			};
			coreWebView.FrameNavigationStarting += delegate(object? _, CoreWebView2NavigationStartingEventArgs e)
			{
				e.Cancel = true;
			};
			coreWebView.WebMessageReceived += ReceiveAsync;
			view.Source = new Uri("https://fastfinance.local/index.html");
			loading = false;
		}
		catch (WebView2RuntimeNotFoundException)
		{
			if (MessageBox.Show(this, "FAST Finance requires the Microsoft Edge WebView2 Runtime. Open the Microsoft download page?", "WebView2 Runtime", MessageBoxButtons.YesNo, MessageBoxIcon.Asterisk) == DialogResult.Yes)
			{
				Open("https://developer.microsoft.com/microsoft-edge/webview2/");
			}
			Close();
		}
		catch (Exception)
		{
			MessageBox.Show(this, "FAST Finance could not start the desktop interface. Install or repair the Microsoft Edge WebView2 Runtime and reopen the app.", "FAST Finance", MessageBoxButtons.OK, MessageBoxIcon.Hand);
			Close();
		}
	}

	private async void ReceiveAsync(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
	{
		if (e.Source != "https://fastfinance.local/index.html" || lifetime.IsCancellationRequested)
		{
			return;
		}
		string id = "";
		try
		{
			using JsonDocument message = JsonDocument.Parse(e.WebMessageAsJson);
			JsonElement rootElement = message.RootElement;
			id = rootElement.GetProperty("id").GetString() ?? "";
			if (!GuidPattern().IsMatch(id))
			{
				return;
			}
			string text = rootElement.GetProperty("type").GetString();
			JsonElement property = rootElement.GetProperty("payload");
			Reply(id, text switch
			{
				"gateway" => await GatewayAsync(property),
				"restoreSignIn" => await RestoreSignInAsync(property),
				"signOut" => await SignOutAsync(property),
				"theme" => SetAppearance(property),
				"copy" => Copy(property.GetString() ?? ""),
				"export" => Export(property),
				"reportPdf" => await SaveReportPdfAsync(property),
				"newSheet" => Open("https://sheets.google.com/create"),
				"guide" => Open(Path.Combine(AppContext.BaseDirectory, "Getting Started.html")),
				"updates.tokenPage" => Open("https://github.com/settings/personal-access-tokens/new"),
				"updates.check" or "updates.connect" or "updates.download" or "updates.restart" or "updates.installFailure" =>
					await UpdateAsync(text, property),
				"print" => Print(),
				_ => throw new UserMessage("This desktop action is unavailable."),
			}, null);
			if (text == "updates.restart") BeginInvoke((Action)Close);
		}
		catch (OperationCanceledException) when (lifetime.IsCancellationRequested)
		{
		}
		catch (OperationCanceledException)
		{
			Reply(id, null, "Google did not respond in time. Check the connection and retry the same action.");
		}
		catch (HttpRequestException)
		{
			Reply(id, null, "Could not reach Google securely. Check the connection and the deployment URL.");
		}
		catch (UserMessage userMessage)
		{
			Reply(id, null, userMessage.Message);
		}
		catch (Exception)
		{
			Reply(id, null, "The desktop action could not be completed.");
		}
	}

	private async Task<object?> UpdateAsync(string action, JsonElement data)
	{
		try
		{
			switch (action)
			{
				case "updates.check":
					return await updater.CheckAsync(lifetime.Token);
				case "updates.connect":
					await updater.SetTokenAsync(data.GetString()?.Trim() ?? "", lifetime.Token);
					return true;
				case "updates.download":
					return await updater.DownloadAsync(UpdateProgress, lifetime.Token);
				case "updates.restart":
					await updater.StartInstallerAsync(lifetime.Token);
					return true;
				case "updates.installFailure":
					return updater.TakeInstallFailure();
				default:
					throw new UserMessage("This update action is unavailable.");
			}
		}
		catch (InvalidOperationException error) { throw new UserMessage(error.Message); }
		catch (Exception error) when (error is HttpRequestException || error is OperationCanceledException && !lifetime.IsCancellationRequested)
		{
			throw new UserMessage("Could not complete the GitHub request. Check the connection and try again.");
		}
		catch (Exception error) when (error is IOException or UnauthorizedAccessException or CryptographicException)
		{
			throw new UserMessage("Windows could not access the update files. Check available disk space and try again.");
		}
	}

	private void UpdateProgress(int percent)
	{
		if (!loading && !IsDisposed && !lifetime.IsCancellationRequested)
			view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "updateProgress", percent }, JsonOptions));
	}

	private void Reply(string id, object? data, string? error)
	{
		if (!loading && !base.IsDisposed && !lifetime.IsCancellationRequested)
		{
			view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, data, error }, JsonOptions));
		}
	}

	private async Task<JsonElement> GatewayAsync(JsonElement data)
	{
		string endpoint = data.GetProperty("endpoint").GetString()?.Trim() ?? "";
		JsonElement request = data.GetProperty("request");
		JsonElement jsonElement = await PostGatewayAsync(endpoint, request.GetRawText());
		return (request.GetProperty("action").GetString() == "login.verify") ? CompleteSignIn(endpoint, request, jsonElement) : jsonElement;
	}

	private async Task<JsonElement> PostGatewayAsync(string endpoint, string body)
	{
		if (!EndpointPattern().IsMatch(endpoint) || !Uri.TryCreate(endpoint, UriKind.Absolute, out Uri result))
		{
			throw new UserMessage("Paste the HTTPS Apps Script deployment URL ending in /exec.");
		}
		if (body.Length > 100000)
		{
			throw new UserMessage("This request exceeds the supported size.");
		}
		using CancellationTokenSource timeout = CancellationTokenSource.CreateLinkedTokenSource(lifetime.Token);
		timeout.CancelAfter(TimeSpan.FromSeconds(55L));
		using HttpRequestMessage post = new HttpRequestMessage(HttpMethod.Post, result)
		{
			Content = new StringContent(body, Encoding.UTF8, "application/json")
		};
		post.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
		using HttpResponseMessage response = await Client.SendAsync(post, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
		HttpStatusCode statusCode = response.StatusCode;
		if ((uint)(statusCode - 302) <= 1u)
		{
			Uri location = response.Headers.Location;
			if ((object)location == null || !location.IsAbsoluteUri || location.Scheme != Uri.UriSchemeHttps || location.Host != "script.googleusercontent.com" || location.Port != 443 || location.UserInfo.Length != 0 || location.AbsolutePath != "/macros/echo")
			{
				throw new UserMessage("The gateway redirected to a different service. Check that it is deployed as a web app with access set to Anyone.");
			}
			using HttpResponseMessage follow = await Client.GetAsync(location, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
			return await ReadReplyAsync(follow, timeout.Token);
		}
		return await ReadReplyAsync(response, timeout.Token);
	}

	private static async Task<JsonElement> ReadReplyAsync(HttpResponseMessage response, CancellationToken ct)
	{
		if (response.StatusCode == HttpStatusCode.TooManyRequests)
		{
			throw new UserMessage("Google is limiting requests. Please wait and retry.");
		}
		if (!response.IsSuccessStatusCode || response.Content.Headers.ContentType?.MediaType != "application/json")
		{
			throw new UserMessage("The deployment did not return FAST Finance data. Check the /exec URL, web app access, and deployed Apps Script version.");
		}
		long? contentLength = response.Content.Headers.ContentLength;
		if (contentLength.HasValue && contentLength.GetValueOrDefault() > 16777216)
		{
			throw new UserMessage("The workspace response exceeds this version’s supported size.");
		}
		JsonElement result2;
		await using (Stream stream = await response.Content.ReadAsStreamAsync(ct))
		{
			using MemoryStream result = new MemoryStream();
			byte[] block = new byte[32768];
			int num;
			while ((num = await stream.ReadAsync(block, ct)) > 0)
			{
				if (result.Length + num > 16777216)
				{
					throw new UserMessage("The workspace response exceeds this version’s supported size.");
				}
				await result.WriteAsync(block.AsMemory(0, num), ct);
			}
			using JsonDocument jsonDocument = JsonDocument.Parse(result.ToArray());
			if (jsonDocument.RootElement.ValueKind != JsonValueKind.Object)
			{
				throw new UserMessage("This URL did not return a FAST Finance response.");
			}
			result2 = jsonDocument.RootElement.Clone();
		}
		return result2;
	}

	private object SetAppearance(JsonElement data)
	{
		bool boolean = data.GetProperty("dark").GetBoolean();
		bool boolean2 = data.GetProperty("glass").GetBoolean();
		int value = (boolean ? 1 : 0);
		if (OperatingSystem.IsWindowsVersionAtLeast(10, 0, 17763))
		{
			DwmSetWindowAttribute(base.Handle, 20u, ref value, 4);
		}
		int num;
		if (OperatingSystem.IsWindowsVersionAtLeast(10, 0, 22621))
		{
			object value2 = Registry.GetValue("HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", "EnableTransparency", 1);
			num = ((!(value2 is int) || (int)value2 != 0) ? 1 : 0);
		}
		else
		{
			num = 0;
		}
		bool flag = (byte)num != 0;
		int value3 = ((!(boolean2 && flag)) ? 1 : 3);
		bool flag2 = flag && DwmSetWindowAttribute(base.Handle, 38u, ref value3, 4) >= 0 && value3 == 3;
		if (flag)
		{
			int value4 = 2;
			DwmSetWindowAttribute(base.Handle, 33u, ref value4, 4);
		}
		BackColor = (flag2 ? Color.Black : (boolean ? Color.FromArgb(15, 22, 34) : Color.FromArgb(239, 244, 248)));
		view.DefaultBackgroundColor = (flag2 ? Color.Transparent : BackColor);
		return new
		{
			glass = flag2
		};
	}

	private static bool Copy(string text)
	{
		int length = text.Length;
		if ((length > 200000 || length == 0) ? true : false)
		{
			throw new UserMessage("There is no text to copy.");
		}
		Clipboard.SetText(text);
		return true;
	}

	private bool Export(JsonElement data)
	{
		string text = data.GetProperty("text").GetString() ?? "";
		string text2 = data.GetProperty("name").GetString() ?? "";
		if (text.Length > 12582912 || !ExportNamePattern().IsMatch(text2) || text2.EndsWith(".pdf", StringComparison.Ordinal))
		{
			throw new UserMessage("This file cannot be exported.");
		}
		string extension = Path.GetExtension(text2);
		SaveFileDialog saveFileDialog = new SaveFileDialog
		{
			FileName = text2,
			DefaultExt = extension.TrimStart('.'),
			AddExtension = true,
			Filter = ((extension == ".json") ? "JSON file|*.json" : "CSV file|*.csv"),
			OverwritePrompt = true,
			CheckPathExists = true,
			Title = "Save FAST Finance export"
		};
		try
		{
			if (saveFileDialog.ShowDialog(this) != DialogResult.OK)
			{
				return false;
			}
			File.WriteAllText(saveFileDialog.FileName, text, new UTF8Encoding(extension == ".csv"));
			return true;
		}
		finally
		{
			((IDisposable)(object)saveFileDialog)?.Dispose();
		}
	}

	private async Task<bool> SaveReportPdfAsync(JsonElement data)
	{
		string text = data.GetProperty("name").GetString() ?? "";
		if (!ExportNamePattern().IsMatch(text) || !text.EndsWith(".pdf", StringComparison.Ordinal))
		{
			throw new UserMessage("This PDF filename is unavailable.");
		}
		SaveFileDialog dialog = new SaveFileDialog
		{
			FileName = text,
			DefaultExt = "pdf",
			AddExtension = true,
			Filter = "PDF documents|*.pdf",
			OverwritePrompt = true,
			CheckPathExists = true,
			Title = "Save financial report"
		};
		try
		{
			if (dialog.ShowDialog(this) != DialogResult.OK)
			{
				return false;
			}
			CoreWebView2PrintSettings coreWebView2PrintSettings = view.CoreWebView2.Environment.CreatePrintSettings();
			coreWebView2PrintSettings.Orientation = (data.GetProperty("landscape").GetBoolean() ? CoreWebView2PrintOrientation.Landscape : CoreWebView2PrintOrientation.Portrait);
			coreWebView2PrintSettings.PageWidth = 8.27;
			coreWebView2PrintSettings.PageHeight = 11.69;
			double marginTop = (coreWebView2PrintSettings.MarginBottom = 0.52);
			coreWebView2PrintSettings.MarginTop = marginTop;
			marginTop = (coreWebView2PrintSettings.MarginRight = 0.55);
			coreWebView2PrintSettings.MarginLeft = marginTop;
			coreWebView2PrintSettings.ShouldPrintBackgrounds = false;
			coreWebView2PrintSettings.ShouldPrintHeaderAndFooter = false;
			Color previousBackground = view.DefaultBackgroundColor;
			view.DefaultBackgroundColor = Color.White;
			Stream printed;
			try
			{
				printed = await view.CoreWebView2.PrintToPdfStreamAsync(coreWebView2PrintSettings);
			}
			finally
			{
				if (!view.IsDisposed)
				{
					view.DefaultBackgroundColor = previousBackground;
				}
			}
			using Stream pdf = printed;
			string temporary = Path.Combine(Path.GetDirectoryName(dialog.FileName), "." + Guid.NewGuid().ToString("N") + ".tmp");
			try
			{
				await using (FileStream file = File.Create(temporary))
				{
					await pdf.CopyToAsync(file, lifetime.Token);
				}
				File.Move(temporary, dialog.FileName, overwrite: true);
			}
			finally
			{
				File.Delete(temporary);
			}
			return true;
		}
		finally
		{
			((IDisposable)(object)dialog)?.Dispose();
		}
	}

	private static bool Open(string target)
	{
		Process.Start(new ProcessStartInfo(target)
		{
			UseShellExecute = true
		});
		return true;
	}

	private bool Print()
	{
		view.CoreWebView2.ShowPrintUI(CoreWebView2PrintDialogKind.Browser);
		return true;
	}

	protected override void OnFormClosing(FormClosingEventArgs e)
	{
		base.OnFormClosing(e);
		if (!e.Cancel)
		{
			lifetime.Cancel();
		}
	}

	[GeneratedRegex("\\Ahttps://script\\.google\\.com/(?:macros|a/macros/[A-Za-z0-9.-]+)/s/[A-Za-z0-9_-]{10,200}/exec\\z", RegexOptions.CultureInvariant)]
	private static partial Regex EndpointPattern();

	[GeneratedRegex("\\A[a-f0-9]{32}\\z", RegexOptions.CultureInvariant)]
	private static partial Regex GuidPattern();

	[GeneratedRegex("\\A[A-Za-z0-9_-]{1,75}\\.(csv|json|pdf)\\z", RegexOptions.CultureInvariant)]
	private static partial Regex ExportNamePattern();

	[DllImport("dwmapi.dll")]
	private static extern int DwmSetWindowAttribute(nint window, uint attribute, ref int value, int length);

	private JsonElement CompleteSignIn(string endpoint, JsonElement request, JsonElement response)
	{
		if (!response.TryGetProperty("ok", out var value) || value.ValueKind != JsonValueKind.True)
		{
			return response;
		}
		JsonObject result = JsonNode.Parse(response.GetRawText()).AsObject();
		JsonObject signIn = result["data"].AsObject();
		JsonNode? remembered = signIn["remembered"];
		signIn["remembered"] = false;
		bool remember = request.GetProperty("data").TryGetProperty("remember", out var choice) && choice.ValueKind == JsonValueKind.True;
		try
		{
			JsonNode user = signIn["snapshot"]["user"];
			string userId = user["id"].GetValue<string>();
			RememberedAccess? access = null;
			if (remember && remembered is JsonObject)
			{
				access = new(endpoint, userId, remembered["credential"].GetValue<string>(),
					remembered["expires"].GetValue<long>(), user["email"].GetValue<string>(), true);
				if (!ValidRememberedAccess(access))
					throw new CryptographicException("The server returned an invalid device credential.");
			}
			UpdateRememberedAccess(endpoint, userId, access, selectAccount: true);
			signIn["remembered"] = access != null;
			if (remember && access == null)
				signIn["rememberWarning"] = "Update the deployed Apps Script to enable Remember me.";
		}
		catch (Exception ex) when (ex is CryptographicException or IOException or UnauthorizedAccessException or InvalidOperationException or NullReferenceException)
		{
			signIn["rememberWarning"] = "Windows could not update the saved sign-in on this computer.";
		}
		return JsonSerializer.SerializeToElement(result, JsonOptions);
	}

	private async Task<object?> RestoreSignInAsync(JsonElement scope)
	{
		var accounts = ReadRememberedAccounts();
		string? email = null;
		RememberedAccess? access;
		if (scope.ValueKind == JsonValueKind.Object)
		{
			string? endpoint = scope.GetProperty("endpoint").GetString();
			string? userId = scope.TryGetProperty("userId", out var id) ? id.GetString() : null;
			email = scope.TryGetProperty("email", out var address) ? address.GetString() : null;
			access = accounts.FirstOrDefault(account => account.Endpoint == endpoint &&
				(userId == null || account.UserId == userId) &&
				(email == null || string.Equals(email, account.Email, StringComparison.OrdinalIgnoreCase)));
			if (access == null && email != null)
			{
				// Very old credentials did not store an email. Verify it in the reply below.
				access = accounts.FirstOrDefault(account => account.Endpoint == endpoint && account.Email == null &&
					(userId == null || account.UserId == userId));
			}
		}
		else
		{
			access = accounts.FirstOrDefault(account => account.AutoResume != false);
		}
		if (access == null || email == null && access.AutoResume == false)
			return null;

		string body = JsonSerializer.Serialize(new
		{
			version = 2,
			action = "login.resume",
			data = new
			{
				rememberCredential = access.Credential,
				compact = true
			}
		}, JsonOptions);
		JsonElement jsonElement = await PostGatewayAsync(access.Endpoint, body);
		if (!jsonElement.GetProperty("ok").GetBoolean())
		{
			if (jsonElement.TryGetProperty("signInRequired", out var value3) && value3.ValueKind == JsonValueKind.True)
			{
				UpdateRememberedAccess(access.Endpoint, access.UserId, null, expected: access);
				return null;
			}
			throw new UserMessage(jsonElement.GetProperty("error").GetString() ?? "The saved sign-in could not be restored.");
		}
		JsonElement property = jsonElement.GetProperty("data");
		JsonElement property2 = property.GetProperty("snapshot");
		JsonElement property3 = property2.GetProperty("user");
		if (property3.GetProperty("id").GetString() != access.UserId)
		{
			throw new UserMessage("The saved sign-in did not match the workspace account.");
		}
		string text = property3.GetProperty("email").GetString();
		if (email != null && !string.Equals(email, text, StringComparison.OrdinalIgnoreCase))
		{
			return null;
		}
		try
		{
			if (!UpdateRememberedAccess(access.Endpoint, access.UserId, access with { Email = text, AutoResume = true },
				expected: access, selectAccount: true))
				return null;
		}
		catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or CryptographicException)
		{
			throw new UserMessage("Windows could not restore the saved sign-in on this computer.");
		}
		return new
		{
			endpoint = access.Endpoint,
			token = property.GetProperty("token"),
			snapshot = property2,
			remembered = true
		};
	}

	private async Task<object> SignOutAsync(JsonElement data)
	{
		string text = data.GetProperty("endpoint").GetString() ?? "";
		string token = data.GetProperty("token").GetString() ?? "";
		string text2 = data.GetProperty("userId").GetString() ?? "";
		RememberedAccess? rememberedAccess = ReadRememberedAccounts()
			.FirstOrDefault(account => account.Endpoint == text && account.UserId == text2);
		string rememberCredential = "";
		bool keep = false;
		if (rememberedAccess != null)
		{
			keep = data.TryGetProperty("keepRemembered", out var value) && value.ValueKind == JsonValueKind.True;
			try
			{
				var replacement = keep ? rememberedAccess with { AutoResume = false } : null;
				UpdateRememberedAccess(text, text2, replacement, expected: rememberedAccess);
			}
			catch (Exception ex) when (((ex is IOException || ex is UnauthorizedAccessException || ex is CryptographicException) ? 1 : 0) != 0)
			{
				throw new UserMessage("Windows could not update the saved sign-in. Try signing out again.");
			}
			rememberCredential = rememberedAccess.Credential;
		}
		try
		{
			string body = JsonSerializer.Serialize(new
			{
				version = 2,
				action = "logout",
				token = token,
				data = new
				{
					rememberCredential = rememberCredential,
					keepRemembered = keep
				}
			}, JsonOptions);
			JsonElement jsonElement = await PostGatewayAsync(text, body);
			bool boolean = jsonElement.GetProperty("ok").GetBoolean();
			JsonElement value2;
			bool remembered = keep && (!boolean || (jsonElement.GetProperty("data").TryGetProperty("remembered", out value2) && value2.ValueKind == JsonValueKind.True));
			return new
			{
				revoked = boolean,
				remembered = remembered
			};
		}
		catch (Exception ex2) when (((ex2 is HttpRequestException || ex2 is OperationCanceledException || ex2 is UserMessage || ex2 is JsonException || ex2 is KeyNotFoundException || ex2 is InvalidOperationException) ? 1 : 0) != 0)
		{
			return new
			{
				revoked = false,
				remembered = keep
			};
		}
	}

	private static List<RememberedAccess> ReadRememberedAccounts()
	{
		try
		{
			if (!File.Exists(RememberedFile) || new FileInfo(RememberedFile).Length > RememberedFileLimit)
				return [];

			byte[] clear = ProtectedData.Unprotect(File.ReadAllBytes(RememberedFile), null, DataProtectionScope.CurrentUser);
			try
			{
				// 2.5.5 wrote a single object. The next successful sign-in migrates it.
				using var document = JsonDocument.Parse(clear);
				var root = document.RootElement;
				List<RememberedAccess> accounts = root.ValueKind == JsonValueKind.Object
					? [root.Deserialize<RememberedAccess>(JsonOptions)]
					: root.Deserialize<List<RememberedAccess>>(JsonOptions) ?? [];
				return accounts.Where(account => account != null && ValidRememberedAccess(account)).ToList();
			}
			finally
			{
				CryptographicOperations.ZeroMemory(clear);
			}
		}
		catch (Exception ex) when (ex is CryptographicException or IOException or UnauthorizedAccessException or JsonException)
		{
			return [];
		}
	}

	private static bool ValidRememberedAccess(RememberedAccess access)
	{
		if (access.Endpoint != null && EndpointPattern().IsMatch(access.Endpoint) && access.Credential != null && RememberedPattern().IsMatch(access.Credential) && access.Credential.StartsWith(access.UserId + ".", StringComparison.Ordinal))
		{
			return access.Expires > DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
		}
		return false;
	}

	private static bool UpdateRememberedAccess(string endpoint, string userId, RememberedAccess? replacement,
		RememberedAccess? expected = null, bool selectAccount = false)
	{
		try
		{
			if (!RememberedLock.WaitOne(TimeSpan.FromSeconds(3)))
				throw new IOException("The saved sign-ins are in use.");
		}
		catch (AbandonedMutexException)
		{
			// The previous process exited. Its last completed atomic write is readable.
		}

		try
		{
			var accounts = ReadRememberedAccounts();
			if (expected != null && !accounts.Contains(expected))
				return false;
			var next = accounts.Where(account => account.Endpoint != endpoint || account.UserId != userId)
				.Select(account => selectAccount ? account with { AutoResume = false } : account).ToList();
			if (replacement != null)
				next.Insert(0, replacement);
			if (next.SequenceEqual(accounts))
				return true;
			if (next.Count == 0)
				File.Delete(RememberedFile);
			else
				SaveRememberedAccounts(next);
			return true;
		}
		finally
		{
			RememberedLock.ReleaseMutex();
		}
	}

	private static void SaveRememberedAccounts(List<RememberedAccess> accounts)
	{
		Directory.CreateDirectory(LocalFolder);
		byte[] clear = JsonSerializer.SerializeToUtf8Bytes(accounts, JsonOptions);
		byte[] encrypted;
		try
		{
			encrypted = ProtectedData.Protect(clear, null, DataProtectionScope.CurrentUser);
		}
		finally
		{
			CryptographicOperations.ZeroMemory(clear);
		}
		if (encrypted.Length > RememberedFileLimit)
			throw new IOException("The saved sign-ins exceed the supported size.");

		string temp = Path.Combine(LocalFolder, Guid.NewGuid().ToString("N") + ".tmp");
		try
		{
			File.WriteAllBytes(temp, encrypted);
			File.Move(temp, RememberedFile, overwrite: true);
		}
		finally
		{
			File.Delete(temp);
		}
	}

	[GeneratedRegex("\\A[a-f0-9]{32,64}\\.[a-f0-9]{64}\\z", RegexOptions.CultureInvariant)]
	private static partial Regex RememberedPattern();
}
