!include nsDialogs.nsh
!include LogicLib.nsh
!include FileFunc.nsh

!ifndef FAMILY_MENU
  !define FAMILY_MENU "$SMPROGRAMS"
!endif
!define FAMILY_PAYLOADS "$%FAMILY_PAYLOADS%"
!ifndef BUILD_UNINSTALLER
Var familyExisting
Var familySelected
!endif

!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro familyChoice title value y
  ${NSD_CreateRadioButton} 0 ${y} 100% 14u "${title}"
  Pop $1
  IntOp $2 $familyExisting | ${value}
  nsDialogs::SetUserData $1 $2
  ${NSD_OnClick} $1 familyChoose
  ${If} $2 == $familySelected
    ${NSD_Check} $1
  ${EndIf}
!macroend

!macro customHeader
!ifndef BUILD_UNINSTALLER
Function familyInit
  StrCpy $familyExisting 0
  ${If} $perUserInstallationFolder != ""
    ReadINIStr $0 "$perUserInstallationFolder\products.ini" "family" "selection"
    ${If} $0 >= 1
    ${AndIf} $0 <= 7
      StrCpy $familyExisting $0
    ${ElseIf} ${FileExists} "$perUserInstallationFolder\resources\app\run.py"
      StrCpy $familyExisting 4
    ${EndIf}
  ${EndIf}
  StrCpy $familySelected $familyExisting
  ${If} $familySelected == 0
    StrCpy $familySelected 7
  ${EndIf}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/PRODUCTS=" $1
  ${IfNot} ${Errors}
    ${If} $1 == "reading"
      StrCpy $familySelected 1
    ${ElseIf} $1 == "gaming"
      StrCpy $familySelected 2
    ${ElseIf} $1 == "rooms"
      StrCpy $familySelected 3
    ${ElseIf} $1 == "full"
      StrCpy $familySelected 7
    ${Else}
      SetErrorLevel 2
      Quit
    ${EndIf}
    IntOp $familySelected $familySelected | $familyExisting
  ${EndIf}
FunctionEnd

Function familyChoose
  Pop $1
  nsDialogs::GetUserData $1
  Pop $familySelected
FunctionEnd

Function familyPage
  !insertmacro MUI_HEADER_TEXT "Escolha os aplicativos" "O instalador preserva e atualiza os aplicativos existentes."
  nsDialogs::Create 1018
  Pop $0
  ${If} $familyExisting != 0
    !insertmacro familyChoice "Atualizar os aplicativos instalados" 0 4u
  ${EndIf}
  ${If} $familyExisting != 7
    !insertmacro familyChoice "TomorrowPath completo (inclui as duas salas)" 7 22u
  ${EndIf}
  IntOp $0 $familyExisting & 1
  ${If} $0 == 0
    !insertmacro familyChoice "Reading Room" 1 40u
  ${EndIf}
  IntOp $0 $familyExisting & 2
  ${If} $0 == 0
    !insertmacro familyChoice "Gaming Room" 2 58u
  ${EndIf}
  ${If} $familyExisting == 0
    !insertmacro familyChoice "Reading Room e Gaming Room" 3 76u
  ${EndIf}
  nsDialogs::Show
FunctionEnd
!endif
!macroend

!macro customInit
  !ifdef APP_GUID
    StrCpy $hasPerMachineInstallation "0"
    StrCpy $hasPerUserInstallation "1"
    !insertmacro setInstallModePerUser
  !endif
  Call familyInit
!macroend

!macro customPageAfterChangeDir
  Page custom familyPage
!macroend

!macro familyComponent id title bit dir
  IntOp $0 $familySelected & ${bit}
  ${If} $0 != 0
    SetOutPath "$PLUGINSDIR"
    File "/oname=${id}.zip" "${FAMILY_PAYLOADS}\${id}.zip"
    CreateDirectory "${dir}"
    nsisunz::Unzip "$PLUGINSDIR\${id}.zip" "${dir}"
    Pop $0
    ${If} $0 != "success"
      MessageBox MB_ICONSTOP "Falha ao instalar ${title}: $0" /SD IDOK
      SetErrorLevel 1
      Abort
    ${EndIf}
    Delete "$PLUGINSDIR\${id}.zip"
    SetOutPath "$INSTDIR"
    CreateDirectory "${FAMILY_MENU}"
    CreateShortCut "${FAMILY_MENU}\${title}.lnk" "$INSTDIR\TomorrowPath.exe" "--product=${id}" "$INSTDIR\resources\icons\${id}.ico"
  ${EndIf}
!macroend

!macro customInstall
  !insertmacro familyComponent hub "TomorrowPath" 4 "$INSTDIR\resources"
  !insertmacro familyComponent reading "Reading Room" 1 "$INSTDIR\resources\reading"
  !insertmacro familyComponent gaming "Gaming Room" 2 "$INSTDIR\resources\gaming"
  WriteINIStr "$INSTDIR\products.ini" "family" "selection" "$familySelected"
  !ifdef UNINSTALL_REGISTRY_KEY
    ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
    WriteRegDWORD HKCU "${UNINSTALL_REGISTRY_KEY}" "EstimatedSize" "$0"
  !endif
!macroend

!macro customUnInstall
  ${If} ${FileExists} "$INSTDIR\resources\app\run.py"
    Delete "${FAMILY_MENU}\TomorrowPath.lnk"
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\resources\reading\app\run.py"
    Delete "${FAMILY_MENU}\Reading Room.lnk"
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\resources\gaming\app\run.py"
    Delete "${FAMILY_MENU}\Gaming Room.lnk"
  ${EndIf}
!macroend
