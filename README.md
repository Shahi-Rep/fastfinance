# FAST Finance 2.5.5

The exchange form previews a transaction rate and checks the active Apps Script deployment before posting. The Exchange page shows the connected workspace URL and the deployed gateway’s transaction-rate support. Workspace headers contain the page title and actions.

## Source layout

| Path | Contents |
| --- | --- |
| Desktop | Windows host, application manifest, icon, and pinned NuGet project |
| Desktop/Web | Browser interface and protocol 2 Google Sheets gateway |
| Installer | NSIS setup, build command, and the recovered Microsoft WebView2 bootstrapper |
| Docs | Setup guide, Apps Script manifest template, workbook schema, and 2.5.1 recovery report |
| Verification | Original payload inventory, installer disassembly, and synthetic regression tests |

The canonical Apps Script file is [Gateway.gs](Desktop/Web/Gateway.gs).

## Build Windows x64

Use .NET SDK 10.0.404 or a later patch in the 10.0.4xx feature band, Python 3.11 or later, and NSIS 3.08 or later. The project restores .NET 10.0.15 runtime packs and Microsoft.Web.WebView2 1.0.3595.46 from NuGet. The setup carries the self-contained Windows runtime. It uses the recovered Microsoft bootstrapper to install the Evergreen WebView2 Runtime when needed.

Run from the root of the source package.

```sh
python Installer/build-release.py
```

If NSIS is outside your PATH, pass the full path to `makensis` with `--makensis`. The output is `Dist/FAST-Finance-Setup-2.5.5-x64.exe`.

To publish the Windows desktop files separately, run the following command.

```sh
dotnet publish Desktop/FastFinance.csproj -c Release -r win-x64 --self-contained true -p:RestoreLockedMode=true
```

## Connect Google Sheets

Posting transaction rates and exempting administrator entries from review require the gateway supplied with 2.5.3 or newer. Use **Exchange → Check deployment** to see what the connected URL supports. The 2.5.5 gateway also returns its release in its web app response. Follow the [Getting Started guide](Docs/Getting%20Started.html). The [workbook schema](Docs/Sheets-schema.md) describes the data in Sheets. The [Apps Script manifest](Docs/appsscript.json) enables V8 and the advanced Google Sheets service v4 for a blank test project.

## Verify the release

Run the gateway tests with Node.js 22 or later. The tests use a simulated workbook and email service.

```sh
node --test Verification/gateway.test.cjs
```

The browser test uses a simulated WinForms bridge. Install its pinned test dependency and run it in Chromium.

```sh
cd Verification
npm ci
npx playwright install chromium
npm test
```

Set `CHROMIUM_EXECUTABLE` to use an installed Chromium binary. Set `FAST_FINANCE_TEST_WEB_ROOT` to run the browser test against the `Web` directory extracted from a specific installer.

The [recovery report](Docs/Recovery-Report.txt) records the results and the remaining Windows verification limits.
