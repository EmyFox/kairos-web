/**
 * Motor geométrico CSS 3D de Kairos, independiente de React.
 * K y CUBE comparten topología durante la interpolación de vértices (0–100).
 * La escena tiene 13 nodos reutilizables: dos tapas y once caras laterales.
 * IMPORTANTE: cuando m === 1 se reutilizan seis nodos como caras completas
 * y se ocultan los otros siete. Nunca dejar la malla subdividida en el cubo final.
 * 1050 ms de giro + 420 ms de metamorfosis. Sin bucle en reposo.
 */
// Same vertex topology in both silhouettes: recesses close into a solid cube.
const K = [[0,0],[30,0],[30,37],[64,0],[100,0],[57,48],[100,100],[64,100],[30,62],[30,100],[0,100]]
const CUBE = [[0,0],[30,0],[47,0],[64,0],[100,0],[100,48],[100,100],[64,100],[47,100],[30,100],[0,100]]
const K_SHADES = ['top','right','slope-up','top','slope-down','slope-up','bottom','slope-down','right','bottom','left']
// Derive the original K edge shades exactly as in the first version.
K.forEach(([x,y],i)=>{
  const [a,b]=K[(i+1)%K.length], dx=a-x,dy=b-y
  K_SHADES[i]=dy===0?(dx>0?'top':'bottom'):dx===0?(dy<0?'left':'right'):dx>0?'slope-up':'slope-down'
})
const CUBE_SHADES=['top','top','top','top','right','right','bottom','bottom','bottom','bottom','left']
const mix=(a,b,t)=>a+(b-a)*t
const ease=t=>t*t*(3-2*t)
const clip=p=>`polygon(${p.map(([x,y])=>`${x}% ${y}%`).join(',')})`
export const FACE_COUNT=K.length+2
// Una instancia por montaje: no hay estado global ni IDs de DOM compartidos.
export function createLogo(root, size, initial=0) {
  const camera=root.querySelector('.kairos-prism__camera')
  const rotor=root.querySelector('.kairos-prism__rotor')
  const faces=[...rotor.children]
  const media=window.matchMedia('(prefers-reduced-motion: reduce)')
  let state=initial===1?1:0, target=state, frame=null, disposed=false
  const px=x=>`${x}px`
  // m: 0 = K; 1 = cubo; yaw: ángulo de giro en grados.
  function draw(m, yaw) {
    const side=Math.max(1,Number(size)*mix(.625,.7,m)||1)
    const depth=mix(side*.66,side,m), half=depth/2, unit=side/100
    const p=K.map(([x,y],i)=>[mix(x,CUBE[i][0],m),mix(y,CUBE[i][1],m)])
    root.style.setProperty('--morph',`${m*100}%`)
    camera.style.transform=`rotateX(${mix(-30,-35.26438968,m)}deg)`
    Object.assign(rotor.style,{width:px(side),height:px(side),transform:`rotateY(${yaw}deg)`})
    // A settled cube has exactly six unbroken square faces. Adjacent coplanar
    // strips in the morph mesh can show antialiasing seams, even with equal colors.
    if (m === 1) {
      const planes = [
        [0, 'translateZ'], [1, 'rotateY(180deg) translateZ'],
        [2, 'rotateX(90deg) translateZ'], [6, 'rotateY(90deg) translateZ'],
        [8, 'rotateX(-90deg) translateZ'], [12, 'rotateY(-90deg) translateZ']
      ]
      const active = new Map(planes)
      for (let i = 0; i < faces.length; i++) {
        const f = faces[i]
        if (!active.has(i)) { f.style.display = 'none'; continue }
        Object.assign(f.style, {
          display: 'block', inset: '0', width: px(side), height: px(side),
          clipPath: 'none', transformOrigin: '50% 50%',
          transform: `${active.get(i)}(${half}px)`
        })
      }
      return
    }
    // Restore the polygonal mesh before the inverse morph starts.
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i]
      if (f.style.display === 'none' || (i >= 2 && f.style.transformOrigin !== '0px 0px')) {
        Object.assign(f.style, {display:'block', inset:'auto', clipPath:'none', transformOrigin:i >= 2 ? '0px 0px' : '50% 50%'})
      }
    }
    Object.assign(faces[0].style,{inset:'0',width:px(side),height:px(side),clipPath:clip(p),transform:`translateZ(${half}px)`})
    Object.assign(faces[1].style,{inset:'0',width:px(side),height:px(side),clipPath:clip(p.map(([x,y])=>[100-x,y])),transform:`rotateY(180deg) translateZ(${half}px)`})
    for(let i=0;i<p.length;i++) {
      const [x,y]=p[i], [a,b]=p[(i+1)%p.length], dx=a-x,dy=b-y
      const f=faces[i+2]
      Object.assign(f.style,{left:px(x*unit),top:px(y*unit),width:px(Math.hypot(dx,dy)*unit),height:px(depth),transform:`translateZ(${-half}px) rotateZ(${Math.atan2(dy,dx)*180/Math.PI}deg) rotateX(90deg)`})
    }
  }
  const yaw=m=>mix(33,45,m)
  const color=(f,k,c)=>{f.style.setProperty('--face-k',`var(--k-${k})`);f.style.setProperty('--face-c',`var(--c-${c})`)}
  color(faces[0],'front','front');color(faces[1],'back','back')
  K_SHADES.forEach((s,i)=>color(faces[i+2],s,CUBE_SHADES[i]))
  // Consolidar estado exacto al terminar; garantiza la rama m === 1.
  function settle(){state=target;draw(state,yaw(state));root.dataset.shape=state?'cube':'k';root.dataset.animating='false'}
  function stop(){if(frame!==null)cancelAnimationFrame(frame);frame=null;settle()}
  // Ignorar activaciones mientras hay un giro en curso para evitar solapamientos.
  function toggle(){
    if(disposed||frame!==null)return false
    target=1-state
    if(media.matches){settle();return true}
    root.dataset.animating='true'
    let start
    const tick=now=>{
      if(disposed)return
      start??=now
      const elapsed=now-start
      // A full rotation, then an eased physical morph and camera adjustment.
      const spin=ease(Math.min(1,elapsed/1050))
      const morph=ease(Math.max(0,Math.min(1,(elapsed-1050)/420)))
      const amount=mix(state,target,morph)
      draw(amount,yaw(amount)+360*spin)
      if(elapsed>=1470){frame=null;settle()}else frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick);return true
  }
  // Si se activa la preferencia de movimiento reducido, finalizar sin más RAF.
  const onMotion=e=>{if(e.matches&&frame!==null)stop()}
  media.addEventListener?.('change',onMotion)
  settle()
  return {toggle,get shape(){return state},destroy(){disposed=true;if(frame!==null)cancelAnimationFrame(frame);frame=null;media.removeEventListener?.('change',onMotion)}}
}

