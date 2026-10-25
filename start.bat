@echo off
setlocal
cd /d "%~dp0\CareCostAI-main\stitch_carecost_ai"
where py >nul 2>nul
if %errorlevel%==0 (
  py -m http.server 8000
  exit /b %errorlevel%
)
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 8000
  exit /b %errorlevel%
)
where node >nul 2>nul
if %errorlevel%==0 (
  node -e "const http=require('http'),fs=require('fs'),path=require('path'); const root=process.cwd(); http.createServer((req,res)=>{const file=path.join(root,decodeURIComponent(req.url.split('?')[0])); fs.stat(file,(e,s)=>{if(e||!s.isFile()){res.statusCode=404;res.end('Not found');return;} fs.createReadStream(file).pipe(res);});}).listen(8000,()=>console.log('CareCostAI running at http://localhost:8000'));"
  exit /b %errorlevel%
)
echo Python 3 or Node.js is required to serve the app.
pause
