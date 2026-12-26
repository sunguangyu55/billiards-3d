import {build} from 'vite'
import {readFile,readdir,mkdir,writeFile,cp} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {zipSync} from 'fflate'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const output='release'
const page=join(output,'GitHub-Pages')
await mkdir(page,{recursive:true})
const dependencies=['three','lucide','peerjs','eventemitter3','@msgpack/msgpack','peerjs-js-binarypack','webrtc-adapter','sdp','qrcode','dijkstrajs','@fontsource-variable/manrope','@fontsource-variable/oxanium','ws']
let credits='MIDNIGHT BILLIARDS / THIRD PARTY NOTICES\n'
for(const dependency of dependencies){
  const root=join('node_modules',dependency)
  const meta=JSON.parse(await readFile(join(root,'package.json'),'utf8'))
  const license=(await readdir(root)).find(f=>/^licen[cs]e(\.(?:txt|md))?$/i.test(f))
  if(!license)throw new Error('Missing LICENSE for '+dependency)
  credits+='\n\n---------- '+dependency+' '+meta.version+' ----------\n\n'+await readFile(join(root,license),'utf8')
}
credits=credits.replace(/[ \t]+$/gm,'')
const bundle=await build({
  mode:'production',configFile:false,base:'./',logLevel:'warn',publicDir:false,
  build:{write:false,assetsInlineLimit:10**7,target:'es2022',cssCodeSplit:false,chunkSizeWarningLimit:2000,
    rolldownOptions:{output:{codeSplitting:false}}}
})
const files=(Array.isArray(bundle)?bundle[0]:bundle).output
const scripts=files.filter(f=>f.type==='chunk'),styles=files.filter(f=>f.fileName.endsWith('.css'))
if(scripts.length!==1||styles.length!==1)throw new Error('Expected one script and one stylesheet')
const logo='data:image/svg+xml;base64,'+(await readFile('public/emblem.svg')).toString('base64')
let js=scripts[0].code
js=js.replaceAll('".\/emblem.svg"','"'+logo+'"')
js=js.replaceAll('</script','<\\/script')
const html=String(files.find(f=>f.fileName==='index.html').source).replaceAll('./emblem.svg',logo)
  .replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g,'')
  .replace(/<link[^>]*href="[^"]+\.css"[^>]*>/g,'')
  .replace(/<link[^>]*modulepreload[^>]*>/g,'')
  .replace('</head>',()=>'<style>'+String(styles[0].source)+'</style>\n</head>')
  .replace('</body>',()=>'<script type="module">\n'+js+'\n</script>\n</body>\n<!--\n'+credits.replaceAll('--','—')+'\n-->')
if(/<(script|link)\s+[^>]*(?:src|href)="\.\/assets\//.test(html)||html.includes('./emblem.svg'))throw new Error('External asset remains')
await Promise.all([writeFile(join(output,'极夜台球.html'),html),writeFile(join(page,'index.html'),html),
  writeFile(join(page,'.nojekyll'),''),writeFile(join(output,'THIRD-PARTY-NOTICES.txt'),credits)])
// Encode UTF-8 paths on all platforms and keep the macOS launcher's executable bit.
async function archive(name,root,files,prefix=''){
  // A fixed ZIP date keeps identical releases byte-for-byte stable in Git.
  const entries={},mtime=new Date(2000,0,1)
  for(const path of files){
    const mode=path.endsWith('.command')?0o100755:0o100644
    entries[prefix+path]=[await readFile(join(root,path)),{os:3,attrs:mode<<16,mtime}]
  }
  await writeFile(join(output,name+'.zip'),zipSync(entries,{level:8}))
}
await archive('GitHub-Pages',page,['index.html','.nojekyll'])
const local=join(output,'Midnight-LAN')
await mkdir(join(local,'dist'),{recursive:true})
await mkdir(join(local,'scripts'),{recursive:true})
await Promise.all([
  cp('node_modules/ws',join(local,'node_modules/ws'),{recursive:true}),
  ...['server.mjs','启动局域网.command','scripts/launcher.mjs'].map(path=>cp(path,join(local,path))),
  writeFile(join(local,'启动局域网.cmd'),(await readFile('启动局域网.cmd','utf8')).replace(/\r?\n/g,'\r\n')),
  writeFile(join(local,'dist/index.html'),html),
  writeFile(join(local,'THIRD-PARTY-NOTICES.txt'),credits),
  writeFile(join(local,'使用说明.txt'),[
    '极夜台球 · 局域网版',
    '球房主机需要 Node.js 22.18 或更高版本。完整解压本文件夹，保留 node_modules 目录。',
    'macOS 双击「启动局域网.command」，Windows 双击「启动局域网.cmd」。也可使用 node scripts/launcher.mjs。',
    '请手动用 Ego 访问终端显示的网址。房主点「好友联机」→「局域网」创建房间。',
    '同一 Wi-Fi 的手机可扫邀请二维码加入，无需安装 Node。对战时请保持房主页面和终端打开。',
    '仅在可信的家庭网络使用本地服务。按 Control + C 停止。'
  ].join('\\r\\n'))
])
const wsFiles=await readdir('node_modules/ws',{recursive:true,withFileTypes:true})
const deps=wsFiles.filter(d=>d.isFile()).map(d=>join(d.parentPath,d.name).replaceAll('\\','/')).map(p=>p.slice(p.lastIndexOf('node_modules/ws/')))
await archive('Midnight-LAN',local,['server.mjs','启动局域网.command','启动局域网.cmd','scripts/launcher.mjs','dist/index.html',
  '使用说明.txt','THIRD-PARTY-NOTICES.txt',...deps.sort()],'Midnight-LAN/')
console.log('Standalone and Pages bundles ready · '+(Buffer.byteLength(html)/1024).toFixed(1)+' KiB')
