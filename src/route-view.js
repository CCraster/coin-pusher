import * as THREE from 'three';
import { batchRigidMeshes } from './batch.js';

/** 六站包括终点宝箱：五个中途站 + 第六站终点，进度与到账动作共用游戏时钟。 */
export function routeState(game){
  const job=game.rewardJob;
  if(job?.stage==='route'){
    const t=Math.min(1,Math.max(0,(game.time-job.started)/job.duration)),ease=t*t*(3-2*t);
    return {value:Math.min(6,job.from+(job.to-job.from)*ease),moving:t<1,jackpot:false};
  }
  // 终点宝箱属于六站 60 币专列；转盘大奖期间路线继续表达实际进度。
  return {value:job?.total===60?6:game.station,moving:false,jackpot:job?.total===60};
}

/** 加载预裁切素材，并按可见像素宽高比确定徽章与奖品的显示尺寸。 */
export function loadCutout(url,ready,loader){
  loader.load(url,map=>{
    // WebP 已在构建前按可见边界裁切，首屏直接解码并应用。
    const {width,height}=map.image;
    if(Math.max(width,height)>512){
      const canvas=document.createElement('canvas'),ratio=512/Math.max(width,height);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
      const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(map.image,0,0,canvas.width,canvas.height);map.image=canvas;map.needsUpdate=true;
    }
    map.encoding=THREE.sRGBEncoding;map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;
    ready(map,width/height);
  });
}

/** 五枚铁路珐琅章与宝箱共用视觉中心线，奖额在宝箱下方，整体留出 SPIN 横移净空。 */
export class RouteView {
  constructor(view){
    this.view=view;this.group=new THREE.Group();this.group.position.z=-2.91;view.scene.add(this.group);this.nodes=[];
    const v=view,g=this.group;this.first=-2.45;this.start=-2.45;this.end=2.45;this.y=2.68;this.segments=[];
    // 连接线收在图案中轴后方，细枕木保留铁路语义。
    for(const dy of[-.035,.035])v.bar([this.start,this.y+dy,0],[this.end,this.y+dy,0],.009,'gold',g);
    for(let i=0;i<30;i++)v.box([.02,.14,.015],[this.start+i*(this.end-this.start)/29,this.y,-.01],'dark',g);
    for(let i=1;i<=6;i++){
      const start=this.position(i-1),end=this.position(i);
      const segment=v.box([end-start,.025,.02],[(start+end)/2,this.y,.022],'glow',g);
      segment.material=new THREE.MeshBasicMaterial({color:0x49301b,toneMapped:false});this.segments.push(segment);
    }
    for(let i=1;i<=5;i++){
      const node=new THREE.Group();node.position.set(this.position(i),this.y,.065);g.add(node);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.292,.012,6,40),new THREE.MeshBasicMaterial({color:0x997445,toneMapped:false}));node.add(ring);
      const faceMaterial=new THREE.MeshBasicMaterial({color:0xb29a7b,transparent:true,depthWrite:false,toneMapped:false});
      const face=new THREE.Mesh(new THREE.PlaneGeometry(.58,.58),faceMaterial);face.position.z=.025;node.add(face);
      const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:v.haloMap,color:0xffc35b,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
      glow.position.z=.05;glow.scale.set(.9,.9,1);node.add(glow);
      this.nodes.push({face,faceMaterial,ring,glow,on:false});
    }
    loadCutout('./assets/railway-token-v1.webp',(map,aspect)=>{
      for(const node of this.nodes){node.faceMaterial.map=map;node.faceMaterial.needsUpdate=true;node.face.scale.x=aspect;}v.invalidate();
    },v.assets);
    batchRigidMeshes(g,new Set(this.segments));
    // 宝箱可见高度0.55，与徽章0.58匹配；数字与金币图案共用宝箱下方的奖额中心线。
    loadCutout('./assets/jackpot-chest-v1.webp',(map,aspect)=>{
      this.chest=new THREE.Mesh(new THREE.PlaneGeometry(.55*aspect,.55),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
      this.chest.position.set(this.end,this.y,.09);g.add(this.chest);v.invalidate();
    },v.assets);
    // 数字与图标使用同一纹理和可见字形中心，避免字体留白与3D硬币透视造成大小不一。
    const amountCanvas=document.createElement('canvas');amountCanvas.width=1024;amountCanvas.height=512;
    const ctx=amountCanvas.getContext('2d');ctx.font='700 340px "Arial",sans-serif';
    const metrics=ctx.measureText('60'),radius=130,gap=60,total=metrics.width+gap+radius*2,left=(1024-total)/2;
    const gold=ctx.createLinearGradient(0,100,0,400);gold.addColorStop(0,'#fff2bc');gold.addColorStop(.55,'#f6cd70');gold.addColorStop(1,'#d99a33');
    ctx.fillStyle=gold;ctx.fillText('60',left,256+((metrics.actualBoundingBoxAscent??255)-(metrics.actualBoundingBoxDescent??0))/2);
    const cx=left+metrics.width+gap+radius;
    ctx.beginPath();ctx.arc(cx,256,radius,0,Math.PI*2);ctx.fillStyle=gold;ctx.fill();
    const amountMap=new THREE.CanvasTexture(amountCanvas);amountMap.encoding=THREE.sRGBEncoding;
    // 直接绘制下落币使用的同一纹理，保留奖额整体居中和数字/币面等高。
    this.setCoinFace=image=>{
      ctx.clearRect(cx-radius-1,256-radius-1,radius*2+2,radius*2+2);
      ctx.save();ctx.beginPath();ctx.arc(cx,256,radius,0,Math.PI*2);ctx.clip();ctx.drawImage(image,cx-radius,256-radius,radius*2,radius*2);ctx.restore();amountMap.needsUpdate=true;
    };
    const amount=new THREE.Mesh(new THREE.PlaneGeometry(.90,.45),new THREE.MeshBasicMaterial({map:amountMap,transparent:true,depthWrite:false,toneMapped:false}));
    amount.position.set(this.end,2.18,.13);g.add(amount);
    this.terminalGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:v.haloMap,color:0xffc35b,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
    this.terminalGlow.scale.set(1.20,.95,1);this.terminalGlow.position.set(this.end,this.y,.025);g.add(this.terminalGlow);
    this.pointer=new THREE.Sprite(new THREE.SpriteMaterial({map:v.haloMap,color:0xffd566,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
    this.pointer.scale.set(.5,.2,1);this.pointer.position.set(this.start,this.y,.06);g.add(this.pointer);
  }
  position(value){return value<=1?this.start+(this.first-this.start)*value:this.first+(this.end-this.first)*(value-1)/5;}
  render(game){
    const state=routeState(game),whole=Math.floor(state.value+1e-5);
    this.nodes.forEach((node,i)=>{
      const on=whole>=i+1,pulse=state.moving&&Math.abs(state.value-(i+1))<.25;
      if(node.lastOn!==on){node.lastOn=on;node.on=on;node.faceMaterial.color.setHex(on?0xffffff:0xd0c6b7).convertSRGBToLinear();
      node.ring.material.color.setHex(on?0xfff0bc:0x89744f).convertSRGBToLinear();}node.glow.material.opacity=on?(pulse?.65:.30):0;node.glow.visible=node.glow.material.opacity>.001;
    });
    if(this.lastWhole!==whole){this.lastWhole=whole;this.segments.forEach((segment,i)=>segment.material.color.setHex(state.value>=i+1?0xffcc75:0x49301b).convertSRGBToLinear());}
    this.pointer.position.x=this.position(state.value);this.pointer.material.opacity=state.moving?.7:0;this.pointer.visible=this.pointer.material.opacity>.001;
    this.terminalGlow.material.opacity=state.jackpot?.55+Math.sin(game.time*4)*.10:0;this.terminalGlow.visible=this.terminalGlow.material.opacity>.001;
    if(this.chest&&this.lastChestJackpot!==state.jackpot){this.lastChestJackpot=state.jackpot;this.chest.material.color.setHex(state.jackpot?0xffffff:0xead9bd);}
  }
}
