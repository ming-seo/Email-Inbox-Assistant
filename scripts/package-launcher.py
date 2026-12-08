"""Build self-contained team ZIPs from official, SHA256-verified Node binaries.
Run after building extension. Downloads only from nodejs.org.
"""
from pathlib import Path
import hashlib, io, json, os, shutil, tarfile, urllib.request, zipfile
ROOT = Path(__file__).resolve().parent.parent
VERSION = 'v22.23.5'
TARGETS = {
 'mac-apple-silicon': ('darwin-arm64.tar.gz', 'e7131995759b61a0170b646010d2ad35a5d37b4cb0d471f3e8317eac6f742f3d'),
 'mac-intel': ('darwin-x64.tar.gz', 'c53383238206b9ae4db23c5d8a63645e2e753bec8ab51a49cc81939aa64e9422'),
 'windows-x64': ('win-x64.zip', '4a191082e9706866830379d577d2cc8a50c776fcd9436a8d061b063ed0d9a0e3'),
}
OUT = ROOT/'dist'; CACHE=OUT/'.runtime-cache'; CACHE.mkdir(parents=True,exist_ok=True)
for label,(suffix,checksum) in TARGETS.items():
 filename=f'node-{VERSION}-{suffix}'; archive=CACHE/filename
 if not archive.exists():
  with urllib.request.urlopen(f'https://nodejs.org/dist/{VERSION}/{filename}',timeout=90) as res: archive.write_bytes(res.read())
 assert hashlib.sha256(archive.read_bytes()).hexdigest()==checksum, 'Node checksum mismatch'
 dest=OUT/('Email-Chatbot-'+label);dest.mkdir(parents=True,exist_ok=True)
 (dest/'runtime').mkdir(exist_ok=True);(dest/'server').mkdir(exist_ok=True)
 win=label.startswith('windows')
 if win:
  with zipfile.ZipFile(archive) as z:
   for leaf,out in [('node.exe','node.exe'),('LICENSE','NODE-LICENSE.txt')]:
    match=next(n for n in z.namelist() if n==f'node-{VERSION}-win-x64/{leaf}')
    (dest/'runtime'/out).write_bytes(z.read(match))
 else:
  with tarfile.open(archive,'r:gz') as t:
   for leaf,out in [('bin/node','node'),('LICENSE','NODE-LICENSE.txt')]:
    match=next(n for n in t.getnames() if n.endswith('/'+leaf))
    (dest/'runtime'/out).write_bytes(t.extractfile(match).read())
  (dest/'runtime/node').chmod(0o755)
 shutil.copytree(ROOT/'launcher',dest/'launcher',dirs_exist_ok=True,ignore=shutil.ignore_patterns('test'))
 shutil.copyfile(ROOT/'server/chat.mjs',dest/'server/chat.mjs')
 shutil.copyfile(ROOT/'server/analyze.mjs',dest/'server/analyze.mjs')
 shutil.copytree(ROOT/'extension/.output/chrome-mv3',dest/'extension',dirs_exist_ok=True)
 if win:
  (dest/'Start-Chatbot.bat').write_bytes(b'@echo off\r\ncd /d "%~dp0"\r\n"%~dp0runtime\\node.exe" "%~dp0launcher\\main.mjs"\r\nif errorlevel 1 pause\r\n')
 else:
  p=dest/'Start-Chatbot.command';p.write_text('#!/bin/bash\ncd "$(dirname "$0")" || exit 1\n./runtime/node launcher/main.mjs\nif [ "$?" -ne 0 ]; then read -r -p "Press Enter to close..."; fi\n',newline='\n');p.chmod(0o755)
 shutil.copyfile(ROOT/'launcher/사용방법.txt',dest/'사용방법.txt')
 (dest/'BUILD.json').write_text(json.dumps({'node':VERSION,'source':f'https://nodejs.org/dist/{VERSION}/{filename}','sha256':checksum,'target':label},indent=2))
 zip_path=OUT/(dest.name+'.zip')
 with zipfile.ZipFile(zip_path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for p in dest.rglob('*'):
   if p.is_file():
    assert p.name not in ['.env','settings.json','.graph-session.json']
    info=zipfile.ZipInfo.from_file(p, dest.name+'/'+p.relative_to(dest).as_posix())
    # Windows에서 빌드해도 Mac에서 실행되도록 실행 파일 권한을 ZIP에 직접 기록한다.
    if not win and p.name in ('node','Start-Chatbot.command'): info.create_system=3; info.external_attr=0o100755<<16
    z.writestr(info, p.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
 print(f'{zip_path.name}: {zip_path.stat().st_size//1024//1024} MB',flush=True)
