Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 32
RequestExecutionLevel user
ShowInstDetails show

!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!include "Sections.nsh"
!include "FileFunc.nsh"

!define PRODUCT "FAST Finance for Sheets"
!define PUBLISHER "FAST Technologies"
!define RELEASE "2.5.7"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FastFinanceSheets"
!define WEBVIEW2_KEY "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define START_MENU "$SMPROGRAMS\FAST Finance for Sheets"
!define APP_ICON "${PROJECT_ROOT}/Desktop/FAST Finance Green.ico"
!define UPDATE_STATUS "$LOCALAPPDATA\FAST Finance\UpdateStatus.txt"

Var UpdatePid
Var UpdateStage
Var UpdateBackup

Name "${PRODUCT}"
BrandingText "${PRODUCT}"
OutFile "${OUTPUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\FAST Finance Sheets"
InstallDirRegKey HKCU "${UNINSTALL_KEY}" "InstallLocation"

VIProductVersion "2.5.7.0"
VIAddVersionKey /LANG=1033 "ProductName" "${PRODUCT}"
VIAddVersionKey /LANG=1033 "FileDescription" "${PRODUCT} Setup"
VIAddVersionKey /LANG=1033 "CompanyName" "${PUBLISHER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "${PUBLISHER}"
VIAddVersionKey /LANG=1033 "FileVersion" "${RELEASE}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${RELEASE}"
VIAddVersionKey /LANG=1033 "OriginalFilename" "FAST-Finance-Setup-2.5.7-x64.exe"

!define MUI_ICON "${APP_ICON}"
!define MUI_UNICON "${APP_ICON}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Install FAST Finance"
!define MUI_WELCOMEPAGE_TEXT "Install the Windows app, then sign in or set up a company with a private Google Sheet. This setup supports 64-bit Windows 10 and 11."
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_HEADER_TEXT "Choose shortcuts"
!define MUI_PAGE_HEADER_SUBTEXT "Select Desktop shortcut to add FAST Finance to your desktop."
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\FAST Finance.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open FAST Finance"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "FAST Finance requires 64-bit Windows."
    SetErrorLevel 1
    Abort
  ${EndIf}
  SetShellVarContext current
  SetRegView 64
  ReadRegStr $0 HKCU "${UNINSTALL_KEY}" "InstallLocation"
  ${If} $0 != ""
    StrCpy $INSTDIR $0
  ${EndIf}
  ${GetParameters} $0
  ${GetOptions} $0 "/FASTUPDATE=" $UpdatePid
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\FAST Finance Installer") p.r0 ?e'
  Pop $1
  ${If} $1 == 183
    ${If} $UpdatePid != ""
      Call MarkUpdateFailure
    ${Else}
      MessageBox MB_OK|MB_ICONEXCLAMATION "Another FAST Finance installer is running." /SD IDOK
    ${EndIf}
    SetErrorLevel 1
    Abort
  ${EndIf}
  ${If} $UpdatePid != ""
    SetSilent silent
    ${IfNot} ${FileExists} "$INSTDIR\FAST Finance.exe"
      Call MarkUpdateFailure
      SetErrorLevel 1
      Abort
    ${EndIf}
    System::Call 'kernel32::OpenProcess(i 0x00100000, i 0, i $UpdatePid) p.r0'
    ${If} $0 P<> 0
      System::Call 'kernel32::WaitForSingleObject(p r0, i 45000) i.r1'
      System::Call 'kernel32::CloseHandle(p r0)'
      ${If} $1 != 0
        Call MarkUpdateFailure
        SetErrorLevel 1
        Abort
      ${EndIf}
    ${EndIf}
  ${EndIf}
FunctionEnd

Function MarkUpdateFailure
  CreateDirectory "$LOCALAPPDATA\FAST Finance"
  ClearErrors
  FileOpen $0 "${UPDATE_STATUS}" w
  ${IfNot} ${Errors}
    FileWrite $0 "Update failed"
    FileClose $0
  ${EndIf}
FunctionEnd

Function StopUpdate
  SetOutPath "$TEMP"
  ${If} $UpdateStage != ""
    RMDir /r "$UpdateStage"
  ${EndIf}
  Call MarkUpdateFailure
  ${If} ${FileExists} "$INSTDIR\FAST Finance.exe"
    Exec '$\"$INSTDIR\FAST Finance.exe$\"'
  ${EndIf}
  SetErrorLevel 1
  Abort
FunctionEnd

Function EnsureWebView2
  SetRegView 32
  ReadRegStr $0 HKLM "${WEBVIEW2_KEY}" "pv"
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "${WEBVIEW2_KEY}" "pv"
  ${EndIf}
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    DetailPrint "Installing Microsoft Edge WebView2 Runtime..."
    InitPluginsDir
    File "/oname=$PLUGINSDIR\MicrosoftEdgeWebview2Setup.exe" "${PROJECT_ROOT}/Installer/MicrosoftEdgeWebview2Setup.exe"
    ClearErrors
    ExecWait '$\"$PLUGINSDIR\MicrosoftEdgeWebview2Setup.exe$\" /silent /install' $0
    ${If} ${Errors}
    ${OrIf} $0 != 0
      MessageBox MB_OK|MB_ICONSTOP "Microsoft Edge WebView2 could not be installed. Install the Evergreen WebView2 Runtime from Microsoft, then run this setup again."
      SetErrorLevel 1
      Abort
    ${EndIf}
  ${EndIf}
  SetRegView 64
FunctionEnd

Section "FAST Finance" ProgramFiles
  SectionIn RO
  ${If} $UpdatePid == ""
    Call EnsureWebView2
    SetOutPath "$INSTDIR"
  ${Else}
    ${GetParent} "$INSTDIR" $0
    ClearErrors
    GetTempFileName $UpdateStage "$0"
    ${If} ${Errors}
      Call StopUpdate
    ${EndIf}
    Delete "$UpdateStage"
    SetOutPath "$UpdateStage"
    ${If} ${Errors}
      Call StopUpdate
    ${EndIf}
  ${EndIf}
  ClearErrors
  File /r "${PAYLOAD}/*"
  ${If} ${Errors}
    ${If} $UpdatePid != ""
      Call StopUpdate
    ${EndIf}
    SetErrorLevel 1
    Abort
  ${EndIf}
  ClearErrors
  WriteUninstaller "$OUTDIR\Uninstall.exe"
  ${If} ${Errors}
    ${If} $UpdatePid != ""
      Call StopUpdate
    ${EndIf}
    SetErrorLevel 1
    Abort
  ${EndIf}

  ${If} $UpdatePid != ""
    SetOutPath "$TEMP"
    ${GetParent} "$INSTDIR" $0
    ClearErrors
    GetTempFileName $UpdateBackup "$0"
    ${If} ${Errors}
      Call StopUpdate
    ${EndIf}
    Delete "$UpdateBackup"
    ClearErrors
    Rename "$INSTDIR" "$UpdateBackup"
    ${If} ${Errors}
      Call StopUpdate
    ${EndIf}
    ClearErrors
    Rename "$UpdateStage" "$INSTDIR"
    ${If} ${Errors}
      Rename "$UpdateBackup" "$INSTDIR"
      Call StopUpdate
    ${EndIf}
    StrCpy $UpdateStage ""
    SetOutPath "$INSTDIR"
  ${EndIf}
  CreateDirectory "${START_MENU}"
  CreateShortCut "${START_MENU}\FAST Finance.lnk" "$INSTDIR\FAST Finance.exe" "" "$INSTDIR\FAST Finance Green.ico"
  CreateShortCut "${START_MENU}\Getting Started.lnk" "$INSTDIR\Getting Started.html"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "${PRODUCT}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${RELEASE}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\FAST Finance Green.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
  WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '$\"$INSTDIR\Uninstall.exe$\" /S'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
  SectionGetSize ${ProgramFiles} $0
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "EstimatedSize" $0
SectionEnd

Section /o "Desktop shortcut" DesktopShortcut
  CreateShortCut "$DESKTOP\FAST Finance.lnk" "$INSTDIR\FAST Finance.exe" "" "$INSTDIR\FAST Finance Green.ico"
SectionEnd

Section "-Register shortcuts"
  StrCpy $0 ""
  ${If} ${SectionIsSelected} ${DesktopShortcut}
    StrCpy $0 "--desktop"
  ${ElseIf} $UpdatePid != ""
  ${AndIf} ${FileExists} "$DESKTOP\FAST Finance.lnk"
    StrCpy $0 "--desktop"
  ${EndIf}
  ClearErrors
  ExecWait '$\"$INSTDIR\FAST Finance.exe$\" --register-shortcuts $0' $1
  ${If} ${Errors}
  ${OrIf} $1 != 0
    DetailPrint "Windows could not register the FAST Finance shortcut identity."
  ${EndIf}
SectionEnd

Section "-Restart after update"
  ${If} $UpdatePid != ""
    ClearErrors
    Exec '$\"$INSTDIR\FAST Finance.exe$\"'
    ${If} ${Errors}
      Call MarkUpdateFailure
      SetErrorLevel 1
      Abort
    ${EndIf}
    RMDir /r "$UpdateBackup"
  ${EndIf}
SectionEnd

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${ProgramFiles} "Install FAST Finance and a Start menu shortcut."
  !insertmacro MUI_DESCRIPTION_TEXT ${DesktopShortcut} "Create a FAST Finance shortcut on your desktop."
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section "Uninstall"
  SetRegView 64
  SetShellVarContext current
  Delete "${START_MENU}\FAST Finance.lnk"
  Delete "${START_MENU}\Getting Started.lnk"
  RMDir "${START_MENU}"
  Delete "$DESKTOP\FAST Finance.lnk"
  !include "${UNINSTALL_COMMANDS}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
SectionEnd
