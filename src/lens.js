import * as T from 'three'

// A depth-aware lens pass for film shots. The opaque world writes linear light
// and a depth buffer once. Composite the bokeh, highlights and tone curve here.
export function lens(renderer) {
  const plane=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const u={frame:{},depthTex:{},texel:{value:new T.Vector2()},focus:{value:3},intensity:{value:1},nearFar:{value:new T.Vector2()}}
  const mat=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:u,
    vertexShader:'varying vec2 coord;void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D frame,depthTex;
      uniform vec2 texel,nearFar;
      uniform float focus,intensity;
      varying vec2 coord;
      float depthAt(vec2 p){
        float z=texture2D(depthTex,p).x;
        return nearFar.x*nearFar.y/(nearFar.y-z*(nearFar.y-nearFar.x));
      }
      void main(){
        float d=depthAt(coord);
        float coc=smoothstep(.13,.86,abs(1.-focus/max(.01,d)))*intensity;
        vec3 col=texture2D(frame,coord).rgb;
        vec3 rings=vec3(0.);
        vec3 halo=vec3(0.);
        vec2 ray=vec2(.71,.71);
        for(int i=0;i<12;i++){
          ray=mat2(-.73737,-.67549,.67549,-.73737)*ray;
          vec2 delta=texel*ray*sqrt(float(i)+.5);
          rings+=texture2D(frame,coord+delta*(.28+1.24*coc)).rgb;
          halo+=max(vec3(0.),texture2D(frame,coord+delta*4.).rgb-1.15);
        }
        col=mix(col,rings/12.,min(.94,coc+.115));
        col+=halo*.006;
        col*=mix(vec3(.97,.99,1.03),vec3(1.025,1.01,.973),smoothstep(.01,.64,dot(col,vec3(.25,.65,.1))));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  plane.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
  let target=null
  const size=new T.Vector2()
  return function composite(scene,camera,focus,aperture){
    const supported=renderer.extensions.has('EXT_color_buffer_float')
    if(!supported||!aperture){
      if(target){target.dispose();target=null}
      renderer.render(scene,camera);return
    }
    renderer.getDrawingBufferSize(size)
    if(!target){
      target=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType)})
    }
    target.setSize(size.x,size.y)
    u.frame.value=target.texture;u.depthTex.value=target.depthTexture
    u.nearFar.value.set(camera.near,camera.far)
    u.focus.value=focus;u.intensity.value=aperture
    u.texel.value.set(1/size.x,1/size.y)
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null)
    renderer.render(plane,quadCam)
  }
}
