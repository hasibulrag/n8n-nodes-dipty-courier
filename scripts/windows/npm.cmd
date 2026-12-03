@ECHO OFF
REM Windows workaround for `n8n-node dev` (@n8n/node-cli <= 1.4.2).
REM The CLI starts `cmd /s /c ""npm" "exec" ...""`. Calling a quoted batch
REM file makes cmd resolve %~dp0 to the current folder, so the stock npm.cmd
REM looks for node_modules\npm\bin\npm-cli.js inside this project and fails.
REM This shim calls the npm that is running `npm run dev:win` directly.
IF "%npm_execpath%"=="" (
  ECHO Run this through "npm run dev:win" so npm_execpath is set. 1>&2
  EXIT /B 1
)
IF "%npm_node_execpath%"=="" (
  node "%npm_execpath%" %*
) ELSE (
  "%npm_node_execpath%" "%npm_execpath%" %*
)
