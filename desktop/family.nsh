!include nsDialogs.nsh
!include LogicLib.nsh
!include FileFunc.nsh

!ifndef FAMILY_MENU
  !define FAMILY_MENU "$SMPROGRAMS"
!endif
!define FAMILY_PAYLOADS "$%FAMILY_PAYLOADS%"
!if /FileExists "${FAMILY_PAYLOADS}\hub.zip"
!else
  !error "Falta hub.zip em FAMILY_PAYLOADS. Gere o instalador com build_family.py."
!endif
!ifndef BUILD_UNINSTALLER
Var familyExisting
Var familySelected
Var familyAvailable
Var familyTop
!endif

; O número é o bit gravado em products.ini. Instalações existentes dependem dele: só acrescente.
!macro familyProducts each
  !insertmacro ${each} hub "TomorrowPath" 4 "$INSTDIR\resources"
  !insertmacro ${each} reading "Reading Room" 1 "$INSTDIR\resources\reading"
  !insertmacro ${each} gaming "Gaming Room" 2 "$INSTDIR\resources\gaming"
  !insertmacro ${each} watch "Watch Room" 8 "$INSTDIR\resources\watch"
  !insertmacro ${each} social "Social Room" 16 "$INSTDIR\resources\social"
  !insertmacro ${each} content "Content Room" 32 "$INSTDIR\resources\content"
  !insertmacro ${each} finance "Finance Room" 64 "$INSTDIR\resources\finance"
!macroend

!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; O build só deixa em FAMILY_PAYLOADS as salas fixadas em rooms.lock.json.
!macro familyOffer id title bit dir
  !if /FileExists "${FAMILY_PAYLOADS}\${id}.zip"
    IntOp $familyAvailable $familyAvailable | ${bit}
  !endif
!macroend

!macro familyMatch id title bit dir
  ${If} $2 == "${id}"
    StrCpy $5 ${bit}
  ${EndIf}
!macroend

!macro familyCheckbox id title bit dir
  IntOp $2 $familyAvailable & ${bit}
  ${If} $2 != 0
    IntOp $3 $familyExisting & ${bit}
    IntFmt $4 "%du" $familyTop
    ${If} $3 != 0
      ${NSD_CreateCheckBox} 0 $4 100% 14u "${title} (instalado)"
    ${Else}
      ${NSD_CreateCheckBox} 0 $4 100% 14u "${title}"
    ${EndIf}
    Pop $1
    nsDialogs::SetUserData $1 ${bit}
    ${NSD_OnClick} $1 familyToggle
    IntOp $2 $familySelected & ${bit}
    ${If} $2 != 0
      ${NSD_Check} $1
    ${EndIf}
    ${If} $3 != 0
      EnableWindow $1 0
    ${EndIf}
    IntOp $familyTop $familyTop + 18
  ${EndIf}
!macroend

!macro customHeader
!ifndef BUILD_UNINSTALLER
Function familyInit
  StrCpy $familyAvailable 0
  !insertmacro familyProducts familyOffer
  StrCpy $familyExisting 0
  ; Sem registro, uma atualização interrompida deixa a seleção na pasta de destino.
  StrCpy $1 $perUserInstallationFolder
  ${If} $1 == ""
    StrCpy $1 $INSTDIR
  ${EndIf}
  ReadINIStr $0 "$1\products.ini" "family" "selection"
  ${If} $0 >= 1
    StrCpy $familyExisting $0
  ${ElseIf} ${FileExists} "$1\resources\app\run.py"
    StrCpy $familyExisting 4
  ${EndIf}
  ; A atualização remove os programas antigos. Sem o pacote de um deles, ele sumiria.
  IntOp $0 $familyExisting & $familyAvailable
  ${If} $0 != $familyExisting
    MessageBox MB_ICONSTOP "Este instalador não traz todos os aplicativos que você já tem. Use um instalador com todos eles." /SD IDOK
    SetErrorLevel 3
    Quit
  ${EndIf}
  StrCpy $familySelected $familyExisting
  ${If} $familySelected == 0
    StrCpy $familySelected 7
  ${EndIf}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/PRODUCTS=" $1
  ${IfNot} ${Errors}
    Call familyParse
    Return
  ${EndIf}
  ; Sem "=" ou com a opção inteira entre aspas, GetOptions não a encontra. Recuse em vez de ignorar.
  StrCpy $2 0
  ${Do}
    StrCpy $1 $0 9 $2
    ${If} $1 == "/PRODUCTS"
      SetErrorLevel 2
      Quit
    ${EndIf}
    IntOp $2 $2 + 1
  ${LoopUntil} $1 == ""
FunctionEnd

; Lê de $1 os IDs separados por vírgula. "rooms" e "full" valem o mesmo que na 0.2.0.
Function familyParse
  StrCpy $familySelected $familyExisting
  StrCpy $1 "$1,"
  ${Do}
    StrCpy $3 0
    ${Do}
      StrCpy $2 $1 1 $3
      ${If} $2 == ","
        ${ExitDo}
      ${EndIf}
      IntOp $3 $3 + 1
    ${Loop}
    StrCpy $2 $1 $3
    IntOp $3 $3 + 1
    StrCpy $1 $1 "" $3
    StrCpy $5 0
    ${If} $2 == "rooms"
      StrCpy $5 3
    ${ElseIf} $2 == "full"
      StrCpy $5 7
    ${ElseIf} $2 == "all"
      StrCpy $5 $familyAvailable
    ${EndIf}
    !insertmacro familyProducts familyMatch
    IntOp $4 $5 & $familyAvailable
    ${If} $5 == 0
    ${OrIf} $4 != $5
      SetErrorLevel 2
      Quit
    ${EndIf}
    IntOp $familySelected $familySelected | $5
  ${LoopUntil} $1 == ""
FunctionEnd

Function familyToggle
  Pop $1
  nsDialogs::GetUserData $1
  Pop $2
  ${NSD_GetState} $1 $3
  ${If} $3 == ${BST_CHECKED}
    IntOp $familySelected $familySelected | $2
  ${Else}
    IntOp $2 $2 ~
    IntOp $familySelected $familySelected & $2
  ${EndIf}
FunctionEnd

Function familyPage
  !insertmacro MUI_HEADER_TEXT "Escolha os aplicativos" "Cada um funciona sozinho. Os já instalados são atualizados e mantêm seus dados."
  nsDialogs::Create 1018
  Pop $0
  StrCpy $familyTop 4
  !insertmacro familyProducts familyCheckbox
  nsDialogs::Show
FunctionEnd

Function familyPageLeave
  ${If} $familySelected == 0
    MessageBox MB_ICONEXCLAMATION "Marque pelo menos um aplicativo."
    Abort
  ${EndIf}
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
  Page custom familyPage familyPageLeave
!macroend

!macro familyComponent id title bit dir
  !if /FileExists "${FAMILY_PAYLOADS}\${id}.zip"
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
  !endif
!macroend

; Durante a extração, products.ini guarda só o que já estava instalado. Se ela falhar, repetir o
; instalador recupera esses aplicativos, e os novos continuam por escolher.
!macro familyKeepExisting
  ${If} $familyExisting != 0
    WriteINIStr "$INSTDIR\products.ini" "family" "selection" "$familyExisting"
  ${EndIf}
!macroend

; O electron-builder chama este ponto depois de remover a versão anterior e antes de extrair a casca.
; A conferência repete a padrão dele.
!macro customUnInstallCheck
  ${If} ${Errors}
    DetailPrint "Uninstall was not successful. Not able to launch uninstaller!"
  ${ElseIf} $R0 != 0
    MessageBox MB_ICONEXCLAMATION "$(uninstallFailed): $R0" /SD IDOK
    SetErrorLevel 2
    Quit
  ${EndIf}
  CreateDirectory "$INSTDIR"
  !insertmacro familyKeepExisting
!macroend

!macro customInstall
  !insertmacro familyKeepExisting
  !insertmacro familyProducts familyComponent
  WriteINIStr "$INSTDIR\products.ini" "family" "selection" "$familySelected"
  !ifdef UNINSTALL_REGISTRY_KEY
    ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
    WriteRegDWORD HKCU "${UNINSTALL_REGISTRY_KEY}" "EstimatedSize" "$0"
  !endif
!macroend

!macro familyShortcutRemoval id title bit dir
  ${If} ${FileExists} "${dir}\app\run.py"
    Delete "${FAMILY_MENU}\${title}.lnk"
  ${EndIf}
!macroend

!macro customUnInstall
  !insertmacro familyProducts familyShortcutRemoval
!macroend
