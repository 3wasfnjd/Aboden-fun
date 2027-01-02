"""python3 build.py [names...]  ->  ../../assets/models/*.glb and preview renders"""
import sys,os,math,numpy as np,bpy
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import heroes,birds
from mathutils import Vector
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/models/'); SHOT='/tmp/shots/'
SUIT={'girl':('#f54e2a','#ffbf49'),'boy':('#275cec','#00d3f0')}
def make(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s,bones=heroes.hero(name=='girl') if name in('girl','boy') else getattr(birds,name)()
    V=np.concatenate(s.v); me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],s.f); me.validate(); ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); 
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_auto_smooth(angle=math.radians(62)) if False else None
    def attr(nm,A):
        x=me.color_attributes.new(nm,'FLOAT_COLOR','POINT'); x.data.foreach_set('color',np.column_stack([A,np.ones(len(A))]).astype(np.float32).ravel())
    attr('Paint',np.concatenate(s.col)); F=np.column_stack([np.concatenate(s.uv),np.concatenate(s.uv2)]); attr('Tint',np.column_stack([F[:,:2],F[:,2]])); attr('Feel',np.column_stack([F[:,3]*.25+.5,0*F[:,0],0*F[:,0]]))
    ar=bpy.data.armatures.new('rig'); rig=bpy.data.objects.new('rig',ar); bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='EDIT')
    for n,p,h in bones:       # every bone points straight up, so its axes equal the model axes
        b=ar.edit_bones.new(n); b.head=h; b.tail=Vector(h)+Vector((0,0,1.5)); b.roll=0
        if p: b.parent=ar.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    vg={n:ob.vertex_groups.new(name=n) for n,_,_ in bones}
    for st,cnt,ws in s.w:
        tot=sum(ws.values())
        for bn,wv in ws.items():
            wv=wv/np.maximum(tot,1e-6)
            if wv.min()>.999: vg[bn].add(list(range(st,st+cnt)),1.,'REPLACE'); continue
            for i in np.nonzero(wv>.01)[0]: vg[bn].add([st+int(i)],float(wv[i]),'REPLACE')
    keep=ob.vertex_groups.new(name='thin'); face_=[]      # the face, lens and blades keep every vertex
    c=np.concatenate(s.uv2)[:,0]; 
    keep.add([int(i) for i in np.nonzero(c>=.13)[0]],1.,'REPLACE')
    def thin(r):
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active=ob
        d=ob.modifiers.new('d','DECIMATE'); d.ratio=r; d.vertex_group='thin'; d.vertex_group_factor=1.; bpy.ops.object.modifier_apply(modifier='d')
    hum=name in SUIT; thin(.44 if hum else .90)
    get=lambda nm:(lambda x:(me.color_attributes[nm].data.foreach_get('color',x),x.reshape(-1,4)[:,:3].astype(float))[1])(np.empty(len(me.vertices)*4,np.float32))
    ao=me.color_attributes.new('AO','FLOAT_COLOR','POINT'); me.color_attributes.active_color=ao
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=64
    w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=4.5
    m=bpy.data.materials.new('m'); m.use_nodes=True; me.materials.append(m); sc.render.bake.target='VERTEX_COLORS'
    bpy.ops.object.bake(type='AO')
    def finish():
        k=np.clip(get('AO')[:,0],0,1)**.85; col=np.clip(get('Paint')*(.56+.44*k)[:,None]+(1-k)[:,None]*np.array([.03,.0,.02])*.5,0,1)
        if 'Col' in me.color_attributes: me.color_attributes.remove(me.color_attributes['Col'])
        ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.column_stack([np.sqrt(col),np.ones(len(col))]).astype(np.float32).ravel()); me.color_attributes.active_color=ca; me.color_attributes.render_color_index=me.color_attributes.find("Col")     # the exporter reads the render one
        t=get('Tint'); f=(get('Feel')[:,0]-.5)*4; li=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',li)
        for nm,U in (('UVMap',t[:,:2]),('UV2',np.column_stack([t[:,2],f]))):
            l=me.uv_layers.get(nm) or me.uv_layers.new(name=nm); l.data.foreach_set('uv',U[li].astype(np.float32).ravel())
        return col,t[:,:2],t[:,2]
    col,tint,rough=finish()
    ob.parent=rig; md=ob.modifiers.new('rig','ARMATURE'); md.object=rig
    me.calc_loop_triangles(); print('TRIS',name,len(me.loop_triangles),'verts',len(me.vertices))
    os.makedirs(OUT,exist_ok=True)
    def export(fn):
        bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); ob.select_set(True)
        bpy.ops.export_scene.gltf(filepath=OUT+fn,export_format='GLB',use_selection=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_materials='PLACEHOLDER',export_animations=False,export_skins=True,export_tangents=False,export_gltf_copyright='Aboden Games') if False else bpy.ops.export_scene.gltf(filepath=OUT+fn,export_format='GLB',use_selection=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_materials='PLACEHOLDER',export_animations=False,export_skins=True,export_tangents=False)
    go='--noexport' not in sys.argv
    if go: export(name+'.glb')
    preview(name,ob,tint,rough,col)
    if go:                    # light twin for the reflection in the ice
        ob.modifiers.remove(md); thin(.20 if hum else .14); finish(); md=ob.modifiers.new('rig','ARMATURE'); md.object=rig; me.calc_loop_triangles(); print('LOW',len(me.loop_triangles)); export(name+'_low.glb')
def preview(name,ob,tint,rough,col):
    sc=bpy.context.scene; me=ob.data; c=[heroes.lin(x) for x in SUIT.get(name,('#ffffff','#ffffff'))]
    full=col*(1-tint[:,:1]+tint[:,:1]*c[0])*(1-tint[:,1:]+tint[:,1:]*c[1])
    a=me.color_attributes.new('Show','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.column_stack([full,rough]).astype(np.float32).ravel())
    m=me.materials[0]; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); at=nt.nodes.new('ShaderNodeVertexColor'); at.layer_name='Show'
    nt.links.new(at.outputs['Color'],b.inputs['Base Color']); nt.links.new(at.outputs['Alpha'],b.inputs['Roughness']); nt.links.new(b.outputs[0],o.inputs[0])
    w=sc.world; w.use_nodes=True; w.node_tree.nodes.clear(); bg=w.node_tree.nodes.new('ShaderNodeBackground'); wo=w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0],wo.inputs[0]); bg.inputs[0].default_value=(.62,.72,.9,1); bg.inputs[1].default_value=.55
    for p,e,sz in (((60,40,70),42000,30),((40,-70,30),14000,40),((-60,20,60),26000,20)):
        l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=sz; lo=bpy.data.objects.new('l',l); lo.location=p; lo.rotation_euler=(Vector((0,0,22))-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(lo)
    cam=bpy.data.cameras.new('c'); cam.lens=70; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    hum=name in SUIT; sc.cycles.samples=40; sc.cycles.use_denoising=False; sc.render.resolution_x=560; sc.render.resolution_y=760 if hum else 560; sc.view_settings.view_transform='Standard'; sc.view_settings.exposure=-.35
    T=Vector((-2 if hum else -2,0,23.5 if hum else 0)); D=128 if hum else 92
    views={'front':(0,.10),'q':(.65,.16),'side':(1.45,.08),'back':(2.6,.35 if not hum else .22)}
    if hum: views['face']=(.28,.06)
    for v,(a_,e_) in views.items():
        t=Vector((0,0,35)) if v=='face' else T; dd=58 if v=='face' else D; co.location=t+Vector((math.cos(a_)*math.cos(e_),math.sin(a_)*math.cos(e_),math.sin(e_)))*dd; co.rotation_euler=(t-co.location).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=SHOT+f'art_{name}_{v}.png'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    os.makedirs(SHOT,exist_ok=True)
    for n in [a for a in sys.argv[1:] if not a.startswith('--')] or ['girl','boy','owl','falcon']: make(n)
