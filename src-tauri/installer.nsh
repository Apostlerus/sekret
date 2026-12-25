; До 0.0.41 ядро лежало в папке core сотнями файлов, теперь оно в engine одним. Старую папку обновление само не убирает
!macro NSIS_HOOK_POSTINSTALL
  RMDir /r "$INSTDIR\core"
!macroend
