import './ui/game.css'
import './ui/panels.css'
import {App} from './app.ts'
try{
  const app=new App()
  if(import.meta.env.DEV)Object.assign(window,{app,stage:app.stage})
}catch(e){
  document.getElementById('loader')!.textContent='无法启动 3D 场景，请启用 WebGL 2 后刷新页面'
  console.error(e)
}
