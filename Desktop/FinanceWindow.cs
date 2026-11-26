using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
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

	private bool loading = true;

	private static readonly string RememberedFile = Path.Combine(LocalFolder, "RememberedAccess.dat");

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
				"print" => Print(),
				_ => throw new UserMessage("This desktop action is unavailable."),
			}, null);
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
			throw new UserMessage("The Google Sheets response exceeds this version’s supported size.");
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
					throw new UserMessage("The Google Sheets response exceeds this version’s supported size.");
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
		JsonObject jsonObject = JsonNode.Parse(response.GetRawText()).AsObject();
		JsonObject jsonObject2 = jsonObject["data"].AsObject();
		JsonNode jsonNode = jsonObject2["remembered"];
		jsonObject2.Remove("remembered");
		jsonObject2["remembered"] = false;
		JsonElement value2;
		bool flag = request.GetProperty("data").TryGetProperty("remember", out value2) && value2.ValueKind == JsonValueKind.True;
		try
		{
			if (!flag)
			{
				File.Delete(RememberedFile);
			}
			else if (jsonNode is JsonObject)
			{
				JsonNode jsonNode2 = jsonObject2["snapshot"]["user"];
				RememberedAccess access = new RememberedAccess(endpoint, jsonNode2["id"].GetValue<string>(), jsonNode["credential"].GetValue<string>(), jsonNode["expires"].GetValue<long>(), jsonNode2["email"].GetValue<string>(), true);
				if (!ValidRememberedAccess(access))
				{
					throw new CryptographicException("The server returned an invalid device credential.");
				}
				SaveRememberedAccess(access);
				jsonObject2["remembered"] = true;
			}
			else
			{
				File.Delete(RememberedFile);
				jsonObject2["rememberWarning"] = "Update the deployed Apps Script to enable Remember me.";
			}
		}
		catch (Exception ex) when (((ex is CryptographicException || ex is IOException || ex is UnauthorizedAccessException || ex is InvalidOperationException || ex is NullReferenceException) ? 1 : 0) != 0)
		{
			jsonObject2["rememberWarning"] = "Windows could not update the saved sign-in on this computer.";
		}
		return JsonSerializer.SerializeToElement(jsonObject, JsonOptions);
	}

	private async Task<object?> RestoreSignInAsync(JsonElement scope)
	{
		RememberedAccess access = ReadRememberedAccess();
		if ((object)access == null)
		{
			return null;
		}
		string email = null;
		if (scope.ValueKind == JsonValueKind.Object)
		{
			if (scope.GetProperty("endpoint").GetString() != access.Endpoint)
			{
				return null;
			}
			if (scope.TryGetProperty("userId", out var value) && value.GetString() != access.UserId)
			{
				return null;
			}
			if (scope.TryGetProperty("email", out var value2))
			{
				email = value2.GetString();
			}
			if (email != null && access.Email != null && !string.Equals(email, access.Email, StringComparison.OrdinalIgnoreCase))
			{
				return null;
			}
		}
		if (email == null && access.AutoResume == false)
		{
			return null;
		}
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
				ForgetRememberedAccess(access);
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
		if (ReadRememberedAccess() != access)
		{
			return null;
		}
		RememberedAccess rememberedAccess = access with
		{
			Email = text,
			AutoResume = true
		};
		if (rememberedAccess != access)
		{
			try
			{
				SaveRememberedAccess(rememberedAccess);
			}
			catch (Exception ex) when (((ex is IOException || ex is UnauthorizedAccessException || ex is CryptographicException) ? 1 : 0) != 0)
			{
			}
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
		RememberedAccess rememberedAccess = ReadRememberedAccess();
		string rememberCredential = "";
		bool keep = false;
		if ((object)rememberedAccess != null && rememberedAccess.Endpoint == text && rememberedAccess.UserId == text2)
		{
			keep = data.TryGetProperty("keepRemembered", out var value) && value.ValueKind == JsonValueKind.True;
			try
			{
				if (keep)
				{
					SaveRememberedAccess(rememberedAccess with
					{
						AutoResume = false
					});
				}
				else
				{
					ForgetRememberedAccess(rememberedAccess);
				}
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

	private static RememberedAccess? ReadRememberedAccess()
	{
		try
		{
			if (!File.Exists(RememberedFile) || new FileInfo(RememberedFile).Length > 4096)
			{
				return null;
			}
			byte[] array = ProtectedData.Unprotect(File.ReadAllBytes(RememberedFile), null, DataProtectionScope.CurrentUser);
			try
			{
				RememberedAccess rememberedAccess = JsonSerializer.Deserialize<RememberedAccess>(array, JsonOptions);
				return ((object)rememberedAccess != null && ValidRememberedAccess(rememberedAccess)) ? rememberedAccess : null;
			}
			finally
			{
				CryptographicOperations.ZeroMemory(array);
			}
		}
		catch (Exception ex) when (((ex is CryptographicException || ex is IOException || ex is UnauthorizedAccessException || ex is JsonException) ? 1 : 0) != 0)
		{
			return null;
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

	private static void SaveRememberedAccess(RememberedAccess access)
	{
		Directory.CreateDirectory(LocalFolder);
		byte[] array = JsonSerializer.SerializeToUtf8Bytes(access, JsonOptions);
		byte[] bytes;
		try
		{
			bytes = ProtectedData.Protect(array, null, DataProtectionScope.CurrentUser);
		}
		finally
		{
			CryptographicOperations.ZeroMemory(array);
		}
		string text = Path.Combine(LocalFolder, Guid.NewGuid().ToString("N") + ".tmp");
		try
		{
			File.WriteAllBytes(text, bytes);
			File.Move(text, RememberedFile, overwrite: true);
		}
		finally
		{
			File.Delete(text);
		}
	}

	private static void ForgetRememberedAccess(RememberedAccess expected)
	{
		if (ReadRememberedAccess() == expected)
		{
			File.Delete(RememberedFile);
		}
	}

	[GeneratedRegex("\\A[a-f0-9]{32,64}\\.[a-f0-9]{64}\\z", RegexOptions.CultureInvariant)]
	private static partial Regex RememberedPattern();
}
