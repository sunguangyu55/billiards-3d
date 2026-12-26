import {createClub,lanIPs} from '../server.mjs'
import {access} from 'node:fs/promises'

async function run(){
  try{await access(new URL('../dist/index.html',import.meta.url))}
  catch{console.error('缺少游戏文件。请在源码目录运行 npm run build 或重新解压完整的局域网包。');process.exitCode=1;return}
  const {app}=createClub()
  const first=Number(process.env.PORT||8787)
  let port=first
  const print=already=>{
    console.log('\n  极夜台球  ·  MIDNIGHT BILLIARDS\n')
    console.log('  电脑用 Ego 打开   http://localhost:'+port+'/')
    for(const address of lanIPs())console.log('  同网络手机访问    http://'+address+':'+port+'/')
    console.log('\n  打开「好友联机」→「局域网」→「创建房间」，另一台设备扫码即可加入。\n')
    if(already)console.log('  游戏服务已经在运行，无需重复启动。')
    else console.log('  对战时请保持本窗口打开。按 Control + C 可停止服务。')
  }
  app.on('error',async err=>{
    if(err.code!=='EADDRINUSE'||port>=first+9){console.error('启动失败',err.message);process.exitCode=1;return}
    try{
      const res=await fetch('http://127.0.0.1:'+port+'/api/room',{signal:AbortSignal.timeout(900)})
      const body=await res.json()
      if(body.protocol===1&&body.port===port&&Array.isArray(body.ips)){print(true);return}
    }catch{}
    port++
    app.listen(port,'0.0.0.0')
  })
  app.on('listening',()=>print(false))
  app.listen(port,'0.0.0.0')
}
await run()
