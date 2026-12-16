// World units match the original flight plane at z = 0. Depth is visual only.
window.createFlightView = function createFlightView(T, canvas, onFailure) {
  const W = 1200, H = 580, distance = 1700;
  const renderer = new T.WebGLRenderer({antialias:true, alpha:false});
  const surface = renderer.domElement;
  surface.className = 'flight-view';
  surface.setAttribute('aria-hidden','true');
  surface.addEventListener('webglcontextlost', onFailure, {once:true});
  const scene = new T.Scene();
  // One-way platforms must never hide the player during an upward pass.
  const foreground = new T.Scene();
  renderer.autoClear = false;
  const camera = new T.PerspectiveCamera(2*Math.atan(H/(2*distance))*180/Math.PI, W/H, 10, 4000);
  camera.position.z = distance;
  const eyes = new T.PerspectiveCamera(82,W/H,1,1600);
  foreground.add(eyes);
  const sun = new T.DirectionalLight(0xffefd0, 2.15);
  sun.position.set(-4,7,3);
  scene.add(sun, new T.HemisphereLight(0xfffaff,0x9ca5c3,1.8));
  foreground.add(sun.clone(),new T.HemisphereLight(0xfffaff,0x9ca5c3,1.8));

  const noise = i => (Math.sin(i*81.123+13)*37925.7 % 1 + 1) % 1;
  const tau = Math.PI*2;
  const paint = document.createElement('canvas');
  paint.width=W*2; paint.height=H*2;
  const g=paint.getContext('2d');
  g.scale(2,2);
  const sky=new T.CanvasTexture(paint);
  sky.colorSpace=T.SRGBColorSpace;
  scene.background=sky;

  // Paint the distant landscape once per biome. No large texture uploads during flight.
  function landscape(b) {
    const gradient=g.createLinearGradient(0,0,0,435);
    b.sky.forEach((c,i)=>gradient.addColorStop(i*.5,c));
    g.fillStyle=gradient; g.fillRect(0,0,W,H);
    const glow=g.createRadialGradient(847,146,40,847,146,380);
    glow.addColorStop(0,b.sun+'a0'); glow.addColorStop(1,b.sun+'00');
    g.fillStyle=glow; g.fillRect(0,0,W,H);
    function oval(x,y,w,h,color) {
      g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fillStyle=color;g.fill();
    }
    oval(847,146,53,53,b.sun+'32');
    oval(847,146,45,45,b.sun);
    for(let i=0;i<25;i++){
      const x=noise(i)*W,y=65+noise(i+75)*187;
      oval(x,y,24+noise(i+7)*123,1+noise(i+20)*4,b.sun+'22');
    }
    for(let i=0;i<7;i++){
      const x=385+i*21,y=112+Math.sin(i*.65)*16+i*2;
      g.strokeStyle=b.hills[2]+'aa';g.lineWidth=1.6;
      g.beginPath();g.moveTo(x-7,y-3);g.quadraticCurveTo(x-2,y-3,x,y+1);
      g.quadraticCurveTo(x+2,y-3,x+7,y-3);g.stroke();
    }
    for(let l=0;l<3;l++){
      const ridge=x=> 280+65*l+33*Math.sin(x*.008+l*3)+
        18*Math.cos(x*.023+l)-45*Math.abs(x-600)/600;
      g.globalAlpha=.55+.19*l;
      g.fillStyle=b.hills[l];
      g.beginPath();g.moveTo(0,H);
      for(let x=0;x<=W;x+=10)g.lineTo(x,ridge(x)+noise(x+l)*5);
      g.lineTo(W,H);g.fill();
      for(let i=0;i<230;i++){
        const x=noise(i+l*305)*W,y=ridge(x)+8,h=12+noise(i+56)*(12+l*15);
        g.beginPath();g.moveTo(x-h*.18,y);g.lineTo(x,y-h);g.lineTo(x+h*.18,y);g.fill();
      }
    }
    g.globalAlpha=1;
    const water=g.createLinearGradient(0,455,0,H);
    water.addColorStop(0,b.sky[1]);water.addColorStop(1,b.hills[2]);
    g.fillStyle=water;g.fillRect(0,455,W,125);
    for(let i=0;i<210;i++){
      const x=i%3?noise(i)*W:847+(noise(i)-.5)*170;
      oval(x,455+noise(i+725)*125,3+noise(i+407)*32,.4+noise(i+215),b.sun+(i%3?'30':'69'));
    }
    for(let i=0;i<150;i++){
      const x=noise(i)*W,h=10+noise(i+47)*85*Math.pow(Math.abs(x-600)/600,3);
      g.fillStyle='#132e36aa';g.beginPath();g.moveTo(x-4,H);
      g.lineTo(x+Math.sin(i)*17,H-h);g.lineTo(x+4,H);g.fill();
    }
    sky.needsUpdate=true;
  }

  const materials=new Map();
  function material(color,unlit=false) {
    const key=color+':'+unlit;
    if(!materials.has(key)) materials.set(key,unlit
      ? new T.MeshBasicMaterial({color}) : new T.MeshLambertMaterial({color,flatShading:true}));
    return materials.get(key);
  }
  const ball=new T.SphereGeometry(1,12,8);
  const cone=new T.ConeGeometry(1,1,8);
  const rock=new T.DodecahedronGeometry(1);
  const ring=new T.TorusGeometry(15.7,.95,6,36);
  const circle=new T.CircleGeometry(16,36);
  const twig=new T.CylinderGeometry(1,1,1,6);
  const nest=new T.TorusGeometry(19,3,5,16);
  function group(parent,x=0,y=0,z=0){
    const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
  }
  function mesh(parent,geometry,mat,x,y,z,sx=1,sy=1,sz=1){
    const node=new T.Mesh(geometry,mat);
    node.position.set(x,y,z);node.scale.set(sx,sy,sz);parent.add(node);return node;
  }
  const oval=(parent,color,...args)=>mesh(parent,ball,material(color),...args);
  function rod(parent,color,a,b,r){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const middle=start.clone().lerp(end,.5);
    const node=mesh(parent,twig,material(color),middle.x,middle.y,middle.z,r,start.distanceTo(end),r);
    node.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
    return node;
  }

  // Each rock has a short grassy rim, irregular triangular facets and a tapering base.
  function islandShape(index) {
    const pos=[],colors=[];
    function triangle(a,b,c,color){
      pos.push(...a,...b,...c);
      for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);
    }
    const n=14, rows=[];
    for(const [j,[radius,height]] of [[.98,0],[1,-.14],[.89,-.3],[.58,-.68],[.14,-1]].entries()){
      rows.push(Array.from({length:n},(_,i)=>{
        const angle=i*tau/n, jitter=noise(index*124+j*n+i);
        const r=radius*(1+(j>1?.23:.045)*(jitter-.5));
        return [r*Math.cos(angle)+j*.018,height*(j>1?.88+.25*jitter:1),r*Math.sin(angle)];
      }));
    }
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      triangle([0,0,0],rows[0][k],rows[0][i],new T.Color('#b6d685').multiplyScalar(.85+noise(i)*.22));
      for(let j=0;j<4;j++){
        const a=rows[j],b=rows[j+1];
        const color=new T.Color(['#799a50','#866342','#5c4c48','#41404a'][j]).multiplyScalar(.65+.65*noise(i+index*14+j));
        triangle(a[i],a[k],b[i],color);
        triangle(b[i],a[k],b[k],color.multiplyScalar(.82));
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    return geo;
  }
  const stoneMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function island(i){
    const root=group(scene);
    root.rotation.x=.27;
    const base=mesh(root,islandShape(i),stoneMat,0,0,0);
    const decor=group(root);
    for(let j=0;j<9;j++){
      const x=(j%2?1:-1)*(.44+.42*noise(j+i*10)),z=-4-noise(j+i)*14;
      const h=7+noise(90+i*17+j)*16;
      mesh(decor,cone,material(j%2?'#729445':'#acc956'),x, h*.46,z,.045,h,5).rotation.x=.12;
      if(j%3===0)mesh(decor,rock,material('#8c9275'),x,2,z+7,.075,6,7);
    }
    if(i===0){
      for(let j=0;j<3;j++){
        const rim=mesh(root,nest,material(j===2?'#d7a163':'#875631'),0,2+j*2,0,.92+j*.08,.8,1);
        rim.rotation.x=Math.PI/2;rim.rotation.z=j*.32;
      }
    }
    return {root,base,decor};
  }

  const white='#fff9eb', black='#1e2736', red='#f5562c';
  // The bill stays in camera space so it cannot clip into an approaching island.
  const bill=mesh(eyes,cone,material(red),0,-5.7,-6.8,1.8,10,1);
  bill.rotation.x=-Math.PI/2+.09;
  const billTip=mesh(eyes,cone,material('#ff9651'),0,-5.32,-6.8,.85,10,.72);
  billTip.rotation.x=bill.rotation.x;
  const stork=group(foreground);
  const wings=[],legs=[];
  oval(stork,white,0,1,0,18,10,9);
  oval(stork,black,-15,2,0,11,4,5).rotation.z=-.2;
  const neck=group(stork,10,4,0);
  rod(neck,white,[0,0,0],[6,10,0],4.6);
  rod(neck,white,[6,9,0],[8,19,0],3.7);
  oval(neck,white,6,9,0,4.2,4.2,4.2);
  oval(neck,white,10,19,0,8,7,6.8);
  mesh(neck,cone,material(red),28,18,0,3.3,25,3).rotation.z=-1.67;
  for(const s of [-1,1]){
    oval(neck,black,13,21,s*5.9,1.8,1.9,1.3);
    oval(neck,white,13.4,21.6,s*7,.52,.52,.52);
    const leg=group(stork,s*3,-5,s*3);
    rod(leg,red,[0,0,0],[-1,-13,0],1.3);
    rod(leg,red,[-1,-13,0],[5,-13,0],1.1);
    legs.push(leg);
    const wing=group(stork,3,4,s*6);
    for(let i=0;i<5;i++){
      const feather=oval(wing,black,-19+i*3.6,0,s*(15+i*3),4,2.1,10-i*.65);
      feather.rotation.y=-s*(.68-i*.06);
    }
    oval(wing,'#e7ebea',-7,1,s*10,13,3.6,12).rotation.y=-s*.32;
    wings.push({wing,s});
  }
  const shadowMat=new T.MeshBasicMaterial({color:0x182036,transparent:true,opacity:.32,depthWrite:false});
  const shadow=mesh(scene,ball,shadowMat,0,0,0,20,.65,9);
  shadow.rotation.x=.27;
  function fly(b,t,platforms,scale) {
    stork.scale.setScalar(scale);
    stork.position.set(b.x-W/2,H/2-b.y+(b.grounded?19*(scale-1):0),0);
    stork.rotation.y=b.facing===1?0:Math.PI;
    stork.rotation.z=b.grounded?0:-b.vy*.00046;
    neck.rotation.z=b.grounded?.035*Math.sin(t*2):-.54;
    for(const leg of legs)leg.rotation.z=b.grounded?0:-1.35;
    for(const {wing,s} of wings){
      wing.rotation.x=b.grounded?s*.16:-s*(.22+.92*Math.sin(b.wing));
      wing.rotation.y=b.grounded?-s*1.03:-s*.12;
      wing.scale.setScalar(b.grounded?.65:1);
    }
    let gap=120;
    for(const p of platforms){
      const dy=p.y-b.y-19;
      if(dy>=0 && dy<gap && b.x>=p.x && b.x<=p.x+p.w)gap=dy;
    }
    shadow.visible=gap<120;
    shadow.position.set(b.x-W/2,H/2-b.y-gap-17,0);
    shadowMat.opacity=.36*(1-gap/120);
  }

  // Keep pickups facing the player. The rim stays readable against all eight skies.
  const rimMat=new T.MeshBasicMaterial();
  function token(){
    const root=group(foreground),badge=group(root),check=group(root);
    mesh(badge,circle,material('#18313c',true),0,0,-8);
    mesh(badge,ring,rimMat,0,0,-7);
    const egg=group(badge),flower=group(badge),frog=group(badge);
    const shell=oval(egg,white,0,0,0,8,11,8);
    for(const [x,y,z] of [[-3,3,7],[3,1,7.4],[0,-5,7]])oval(egg,'#b9936e',x,y,z,1.2,1.5,.9);
    rod(flower,'#8fc855',[0,-12,0],[0,2,0],1.3);
    oval(flower,'#97d85a',3,-7,0,4,2,2).rotation.z=.5;
    const petals=[];
    for(let i=0;i<6;i++)petals.push(oval(flower,'#ff93bf',6*Math.cos(i*tau/6),3+6*Math.sin(i*tau/6),1,4.6,4.6,3));
    oval(flower,'#ffbb36',0,3,4,4,4,3);
    const skin=[oval(frog,'#9ddd50',0,-2,0,10,7,7)];
    for(const s of [-1,1]){
      skin.push(oval(frog,'#9ddd50',s*8,-7,1,4.5,2.6,4));
      skin.push(oval(frog,'#9ddd50',s*5,5,1,5,5,4));
      oval(frog,white,s*5,5,4,3.6,3.6,2);
      oval(frog,black,s*5,5,6,1.9,2,1);
    }
    oval(frog,'#fff2ab',0,-4,5,6,3.6,2.5);
    rod(check,'#ecffad',[-5,0,0],[-1,-4,0],1.5);
    rod(check,'#ecffad',[-1,-4,0],[6,5,0],1.5);
    function setup(item){
      egg.visible=item.type==='egg';flower.visible=item.type==='flower';frog.visible=item.type==='frog';
      shell.material=material(item.golden?'#ffcd42':white);
      petals.forEach(node=>node.material=material(item.golden?'#ffe477':'#ff93bf'));
      skin.forEach(node=>node.material=material(item.golden?'#ffcd42':'#9ddd50'));
    }
    return {root,badge,check,setup};
  }
  const islands=Array.from({length:6},(_,i)=>island(i));
  const tokens=islands.map(token);
  const motes=new T.InstancedMesh(rock,new T.MeshBasicMaterial(),100);
  motes.frustumCulled=false;
  scene.add(motes);
  const transform=new T.Matrix4(), tint=new T.Color();
  function sparkle(t,particles,b) {
    let count=0;
    function add(x,y,z,r,color){
      if(count>=motes.instanceMatrix.count)return;
      transform.makeScale(r,r,r).setPosition(x-W/2,H/2-y,z);
      motes.setMatrixAt(count,transform);
      motes.setColorAt(count++,tint.set(color));
    }
    for(let i=0;i<40;i++)add(noise(i)*W+Math.sin(t*.5+i)*18,140+noise(i+67)*365+Math.sin(t+i)*9,
      -40,.9+Math.sin(i+t*2)*.7,b.sun);
    for(const p of particles)add(p.x,p.y,15,3*p.life/p.max,p.color);
    motes.count=count;
    motes.instanceMatrix.needsUpdate=true;
    motes.instanceColor.needsUpdate=true;
  }

  function eyeView(b) {
    const x=b.x-W/2+16*b.facing, y=H/2-b.y+19;
    eyes.position.set(x,y,0);
    eyes.lookAt(x+100*b.facing,y-18-b.vy*.044,0);
    sky.repeat.set(.78,.78);
    sky.offset.set(.11+b.facing*.06+(b.x/W-.5)*.08,.22*(1-Math.min(1,b.y/H)));
  }

  let firstPlatform;
  function draw({platforms,biome,time,bird,particles,collectibleScale,firstPerson}) {
    if(firstPlatform!==platforms[0]){
      firstPlatform=platforms[0];
      landscape(biome);
      rimMat.color.set(firstPlatform.item.golden?'#ffdc62':biome.accent);
      platforms.forEach((p,i)=>{
        const {root,base,decor}=islands[i];
        base.scale.set(p.w/2,p.depth,39);
        decor.scale.x=p.w/2;
        tokens[i].setup(p.item);
      });
    }
    const active=firstPerson?eyes:camera;
    if(firstPerson) eyeView(bird);
    else {
      sky.repeat.set(1,1);
      sky.offset.set(0,0);
    }
    stork.visible=!firstPerson;
    eyes.visible=firstPerson;
    platforms.forEach(({item,x,y,w,depth},i)=>{
      const island=islands[i].root;
      // The simulation wraps from x=1235 to x=-35. Show the next pass ahead.
      const passed=bird.facing>0 ? bird.x>x+w+10 : bird.x<x-10;
      const offset=firstPerson && passed ? bird.facing*(W+70) : 0;
      island.position.set(x+w/2-W/2+offset,H/2-y,0);
      island.rotation.x=firstPerson?0:.27;
      const under=H/2-eyes.position.y-y;
      island.visible=!(firstPerson && under>=-3 && under<depth &&
        Math.abs(eyes.position.x-island.position.x)<w/2+6);
      const {root,badge,check}=tokens[i];
      badge.visible=!item.collected;
      check.visible=item.collected;
      const ahead=(item.x-W/2+offset-eyes.position.x)*bird.facing;
      const size=firstPerson?T.MathUtils.clamp(ahead/150,.22,1.55):Math.pow(collectibleScale,.77);
      const lift=item.collected?0:Math.max(0,16*size-21);
      root.position.set(item.x-W/2+offset,H/2-item.y+lift+Math.sin(time*2+i)*2,0);
      root.visible=!firstPerson || ahead>5;
      root.quaternion.copy(active.quaternion);
      root.scale.setScalar(size);
      badge.rotation.y=.12*Math.sin(time*1.6+i);
    });
    fly(bird,time,platforms,Math.min(1.55,Math.max(1,collectibleScale*.44)));
    if(firstPerson)shadow.visible=false;
    sparkle(time,particles,biome);
    renderer.clear();
    renderer.render(scene,active);
    renderer.clearDepth();
    renderer.render(foreground,active);
    if(!surface.isConnected){
      canvas.after(surface);
      document.querySelector('#edition').textContent='FLIGHT STUDY / 3D';
    }
  }
  function resize(scale,dpr){
    renderer.setPixelRatio(Math.min(2,scale*dpr));
    renderer.setSize(W,H,false);
  }
  function dispose(){
    surface.removeEventListener('webglcontextlost',onFailure);
    surface.remove();
    const resources=new Set([sky,motes,...materials.values()]);
    for(const layer of [scene,foreground]){
      layer.traverse(node=>{if(node.isMesh){resources.add(node.geometry);resources.add(node.material);}});
    }
    resources.forEach(resource=>resource.dispose());
    renderer.dispose();
  }
  return {draw,resize,dispose};
};
