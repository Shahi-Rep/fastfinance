"""Build the FAST Finance 2.5.5 Windows x64 installer."""

import argparse
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
FILENAME = "FAST-Finance-Setup-2.5.5-x64.exe"


def write_uninstall_commands(payload, commands_file):
    def windows_path(path):
        return "\\".join(path.relative_to(payload).parts).replace("$", "$$").replace('"', '$\\"')

    entries = sorted(payload.rglob("*"))
    commands = [f'Delete "$INSTDIR\\{windows_path(path)}"' for path in entries if path.is_file()]
    directories = sorted((path for path in entries if path.is_dir()), key=lambda path: -len(path.parts))
    commands.extend(f'RMDir "$INSTDIR\\{windows_path(path)}"' for path in directories)
    commands_file.write_text("\n".join(commands) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dotnet", default="dotnet")
    parser.add_argument("--makensis", default="makensis")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "Dist")
    args = parser.parse_args()

    output = args.output_dir.resolve()
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="fast-finance-build-", dir=output) as temporary:
        work = Path(temporary)
        payload = work / "publish"
        subprocess.run(
            [
                args.dotnet, "publish", str(ROOT / "Desktop/FastFinance.csproj"),
                "-c", "Release", "-r", "win-x64", "--self-contained", "true",
                "-p:RestoreLockedMode=true", "-p:UseSharedCompilation=false",
                "--artifacts-path", str(work / "artifacts"), "--output", str(payload),
                "--nologo",
            ],
            check=True, cwd=ROOT,
        )
        commands_file = work / "uninstall.nsh"
        write_uninstall_commands(payload, commands_file)
        installer = work / FILENAME
        defines = {
            "PROJECT_ROOT": ROOT,
            "PAYLOAD": payload,
            "UNINSTALL_COMMANDS": commands_file,
            "OUTPUT_FILE": installer,
        }
        flag = "/D" if sys.platform == "win32" else "-D"
        subprocess.run(
            [args.makensis, *(flag + name + "=" + str(value) for name, value in defines.items()),
             str(ROOT / "Installer/FAST-Finance.nsi")],
            check=True, cwd=ROOT,
        )
        os.replace(installer, output / FILENAME)
    print(output / FILENAME)


if __name__ == "__main__":
    main()
