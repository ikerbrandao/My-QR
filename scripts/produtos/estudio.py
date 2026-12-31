# Fotografa os produtos da prévia "ver em uso" com o Cycles. Cada um sai duas vezes, com
# papel branco e com papel preto; web/js/render/photo.js calcula entre as duas qualquer cor.
# Uso: python estudio.py embalagem|cartao|cartaz res=1400 spp=72 out=../../web/photos sim=saco.npz
import json, os, sys, time
import bpy, numpy as np
from mathutils import Euler, Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view as project
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
A = dict(a.split('=') for a in sys.argv[2:])
num = lambda k, d: float(A.get(k, d))
name, out = sys.argv[1], A.get('out', HERE)
RES, SPP = int(A.get('res', 500)), int(A.get('spp', 32))
DESK = 'dfe3e5'
rng = np.random.default_rng(7)

# ---------- texturas ----------

def blur(n, sx, sy):
    h, w = n.shape
    ky, kx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    return np.fft.irfft2(np.fft.rfft2(n) * np.exp(-2 * np.pi**2 * ((kx * sx)**2 + (ky * sy)**2)), s=n.shape)
def noise(shape, sx, sy):
    b = blur(rng.standard_normal(shape), sx, sy)
    return b / b.std()
def tex(a, label):
    im = bpy.data.images.new(label, a.shape[1], a.shape[0], float_buffer=True, is_data=True)
    px = np.ones((*a.shape, 4), np.float32); px[..., :3] = a[::-1, :, None]
    im.pixels.foreach_set(px.ravel()); im.update()
    return im

# ---------- cena ----------

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
paints = []   # os nós que viram branco ou preto
faces = {}    # onde cai cada arte: nome -> pontos no mundo, linha por linha a partir do topo

def add(ob):
    sc.collection.objects.link(ob); return ob
def material(rough=.55, spec=.4, albedo=None, bump=None, alpha=None, depth=.005, fixed=None):
    m = bpy.data.materials.new('m'); m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    def image(a):
        t = n.new('ShaderNodeTexImage'); t.image = tex(a, 't'); t.extension = 'EXTEND'; return t.outputs[0]
    if fixed: b.inputs['Base Color'].default_value = (*fixed, 1)
    else:
        k = n.new('ShaderNodeVectorMath'); k.operation = 'SCALE'; k.inputs[0].default_value = (1, 1, 1)
        if albedo is not None: link.new(image(albedo), k.inputs[0])
        link.new(k.outputs[0], b.inputs['Base Color']); paints.append(k.inputs['Scale'])
    if bump is not None:
        u = n.new('ShaderNodeBump'); u.inputs['Distance'].default_value = depth
        link.new(image(bump), u.inputs['Height']); link.new(u.outputs[0], b.inputs['Normal'])
    if alpha is not None: link.new(image(alpha), b.inputs['Alpha'])
    return m
def mesh(verts, quads, uv, mat, smooth=True):
    me = bpy.data.meshes.new('p'); me.from_pydata(np.asarray(verts, float).tolist(), [], np.asarray(quads).tolist()); me.update()
    if smooth: me.shade_smooth()
    li = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
    me.uv_layers.new(name='uv').data.foreach_set('uv', np.asarray(uv, float)[li].ravel())
    me.materials.append(mat)
    return add(bpy.data.objects.new('p', me))
def light(loc, to, sx, sy, power):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy = sx, sy, power
    q = add(bpy.data.objects.new('l', l)); q.location = loc
    q.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def camera(loc, to, lens, w, h):
    c = bpy.data.cameras.new('c'); c.lens = lens; q = add(bpy.data.objects.new('c', c)); q.location = loc
    q.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = q
    sc.render.resolution_x, sc.render.resolution_y = w, h
def desk(vertical=False):
    bpy.ops.mesh.primitive_plane_add(size=60, rotation=(np.pi / 2, 0, 0) if vertical else (0, 0, 0))
    g = bpy.context.object; g.is_shadow_catcher = True
    g.data.materials.append(material(1, 0, fixed=(.73, .76, .78)))
def world(v):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = v

def embalagem():
    P, w, h = 60, 900, 1320  # 60 px por cm, 15 x 22 cm
    d = np.load(A.get('sim', HERE + '/saco.npz')); co, F, front = d['co'].astype(float), d['faces'], d['front']
    # Alisa os degraus da solda sem encolher nem mexer no contorno.
    near = [set() for _ in co]
    for q in F:
        for a, b in zip(q, np.roll(q, -1)): near[a].add(b); near[b].add(a)
    src = np.concatenate([[k] * len(v) for k, v in enumerate(near)]); to = np.concatenate([sorted(v) for v in near]); deg = np.bincount(src)
    rim = np.unique(np.concatenate([front[0], front[-1], front[:, 0], front[:, -1]]))
    for lam in [.5, -.52] * 6:
        m = np.stack([np.bincount(src, co[to, k], len(co)) for k in range(3)], 1) / deg[:, None] - co
        m[rim] = 0; co += lam * m
    co[:, 2] -= co[:, 2].min()
    t = (co[:, 2] / 2.2)**2  # ninguém solda uma boca perfeitamente reta
    co[:, 1] += t * (.045 + .032 * np.sin(co[:, 0] * 3.1 + .5))
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); x, y = (x + .5) / P, (y + .5) / P
    cx, cy = np.minimum(x, 15 - x), np.minimum(y, 22 - y); soft = lambda v: np.clip(v * P + .5, 0, 1)
    r = .7; a = np.where((cx < r) & (cy < r), soft(r - np.hypot(r - cx, r - cy)), 1.)
    a *= soft(np.hypot(x - 7.5, y - .95) - .3) * soft(np.maximum(np.abs(y - 2.35) - (.32 - cx) * .45, cx - .32))
    inside = np.clip((cx - .8) / .5, 0, 1) * np.clip((y - 1.9) / .6, 0, 1)
    b = np.clip((y - .14) / .05, 0, 1) * np.clip((1.58 - y) / .05, 0, 1) * (.5 + .5 * np.sin(y * 2 * np.pi / .13)) * .9
    b += np.clip((.72 - cx) / .05, 0, 1) * np.clip((y - 1.6) / .1, 0, 1) * (.5 + .5 * np.sin((x + y) * 45)) * (.5 + .5 * np.sin((x - y) * 45)) * .35
    for y0, s, k in ((3.05, .07, 2.6), (3.32, .05, 1.8)): b += np.exp(-((y - y0) / s)**2) * k * np.clip((cx - .7) / .15, 0, 1)
    # Vincos: dobras quase retas que nascem nas soldas e no pé e somem no meio do papel.
    shape = (h, w)
    for k in range(int(num('vincos', 26))):
        side = rng.random()
        if side < .62: x0, y0, ang = (.8 if rng.random() < .5 else 14.2), rng.uniform(5, 20.5), rng.normal(0, .42)
        else: x0, y0, ang = rng.uniform(2, 13), 20.6, np.pi / 2 + rng.normal(0, .7)
        dx, dy = np.cos(ang) * (1 if x0 < 7.5 else -1), np.sin(ang) if side < .62 else -abs(np.sin(ang))
        long, wide = rng.uniform(1.2, 4.6), rng.uniform(.10, .30); high = rng.choice([-1, 1]) * rng.uniform(.8, 2.4)
        u = (x - x0) * dx + (y - y0) * dy; v = -(x - x0) * dy + (y - y0) * dx + .05 * np.sin(u * 2.1 + k) * u
        grow = np.clip(1 - np.abs(u - long * .3) / (long * .85), 0, 1)
        spread = wide * (1 + 1.6 * np.clip(u / long, 0, 1.5))
        b += high * grow**1.4 * np.where(v > 0, np.exp(-v / spread), np.exp(v / (spread * 3.2))) * inside * num('vinco', 1)
    b += (noise(shape, 90, 60) * 1.5 + noise(shape, 40, 46) * .55) * inside * np.clip(.4 + (y - 8) / 12, .4, 1) * num('ondas', 1)
    b += noise(shape, 14, 14) * inside * np.clip((y - 6) / 5, 0, 1) * num('graos', .16)
    b += (noise(shape, 9, .8) * .5 + noise(shape, .9, 6) * .35 + noise(shape, 2.2, 2.2) * .4) * .10
    fleck = blur(((noise(shape, 5, .7) > 2.35) | (noise(shape, .8, 4) > 2.45)).astype(np.float32), .6, .6)
    fibre = np.clip(1 - .018 * np.abs(noise(shape, 14, 1.4)) - .012 * noise(shape, 30, 24) - .16 * np.clip(fleck, 0, 1), 0, 1)
    ob = mesh(co, F, d['uv'], material(num('rough', .5), num('spec', .45), fibre, b, a, num('bump', .0052)))
    ob.modifiers.new('s', 'SUBSURF').render_levels = 2
    ob.rotation_euler[2] = np.radians(num('yaw', 17)); bpy.context.view_layer.update()
    faces['frente'] = [[ob.matrix_world @ Vector(co[v]) for v in row] for row in front[::-1][::3, ::3]]
    desk()
    light((-4.6, -1.9, 3.2), (0, 0, 1), 1.7, 3.2, num('key', 212)); light((4.4, .5, 2.2), (0, 0, 1.1), .6, 3.4, num('rim', 80)); light((.5, -6, 5), (0, 0, 1), 3, 2, num('fill', 66))
    world(num('amb', .37)); camera((0, -10.6, 2.35), (.1, 0, 1.07), 112, RES, RES * 4 // 5)

def leaf(w, h, r, nx, ny, thick):
    """Uma folha com cantos arredondados e espessura, deitada, com o centro na origem."""
    xs, ys = np.linspace(-w / 2, w / 2, nx + 1), np.linspace(h / 2, -h / 2, ny + 1)
    top = np.array([[(x, y, 0) for x in xs] for y in ys])
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y, _ = top[j, i]; dx, dy = abs(x) - (w / 2 - r), abs(y) - (h / 2 - r)
            if r and dx > 0 and dy > 0 and np.hypot(dx, dy) > r:
                k = r / np.hypot(dx, dy); top[j, i, :2] = np.sign(x) * (w / 2 - r + dx * k), np.sign(y) * (h / 2 - r + dy * k)
    n = (nx + 1) * (ny + 1); id = lambda j, i: j * (nx + 1) + i
    v = np.concatenate([top.reshape(-1, 3), top.reshape(-1, 3) - (0, 0, thick)])
    q = [[id(j, i), id(j + 1, i), id(j + 1, i + 1), id(j, i + 1)] for j in range(ny) for i in range(nx)]
    q += [[k + n for k in f[::-1]] for f in q]
    ring = [id(0, i) for i in range(nx, 0, -1)] + [id(j, 0) for j in range(ny)] + [id(ny, i) for i in range(nx)] + [id(j, nx) for j in range(ny, 0, -1)]
    q += [[a, a + n, b + n, b] for a, b in zip(ring, ring[1:] + ring[:1])]
    uv = np.stack([v[:, 0] / w + .5, v[:, 1] / h + .5], 1)
    return v, q, uv, top

def place(v, m): return np.array([m @ Vector(p) for p in v])

def cartao():
    W, H, T = .9, .5, .0042
    s = (500, 900); grain = noise(s, 1.2, 1.2) * .6 + noise(s, 5, 5) * .4
    paper = lambda: material(.62, .3, np.clip(1 - .012 * np.abs(noise(s, 2, 2)), 0, 1), grain, None, num('bump', .00012))
    mat = paper(); v, q, uv, top = leaf(W, H, .012, 45, 25, T)
    turn = Matrix.Rotation(np.radians(num('yaw', 9)), 4, 'Z')
    n = 34; back = Vector((.17, .40, 0))
    for k in range(n):
        j = rng.normal(0, 1, 3) * (.0022, .0022, .45); last = k == n - 1
        m = turn @ Matrix.Translation(back + Vector((j[0], j[1], T * (k + 1)))) @ Matrix.Rotation(np.radians(j[2]), 4, 'Z')
        mesh(place(v, m), q, uv, mat, False)
        if last: faces['verso'] = [[m @ Vector(p) for p in row] for row in top[::5, ::5]]
    # O cartão da frente apoia na quina da pilha.
    high = T * (n + 1) + .001; reach = .30; tilt = np.arcsin(high / reach)
    m = turn @ Matrix.Translation((-.09, back.y - H / 2 - reach * np.cos(tilt), T)) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Rotation(np.radians(-1.5), 4, 'Z') @ Matrix.Translation((0, H / 2, 0))
    bend = lambda p: (p[0], p[1], p[2] - .006 * np.cos(p[0] / W * np.pi) + .006)
    mesh(place([bend(p) for p in v], m), q, uv, mat, False)
    faces['frente'] = [[m @ Vector(bend(p)) for p in row] for row in top[::5, ::5]]
    desk(); light((-2.1, .35, 1.75), (0, .1, 0), .7, .7, num('key', 44)); light((.9, -2.6, 2.2), (0, 0, 0), 1.6, 1.6, num('fill', 30))
    world(num('amb', .45)); camera((.0, -2.75, 3.05), (.03, .26, .02), 92, RES, RES * 4 // 5)

def cartaz():
    W, H = 2.97, 4.2
    s = (1200, 850); mat = material(.42, .42, None, noise(s, 150, 190) * 1. + noise(s, 1.5, 1.5) * .006, None, .012)
    v, q, uv, top = leaf(W, H, 0, 60, 84, .002)
    def curl(p):
        x, z = p[0] / W * 2, p[1] / H * 2  # -1 a 1
        lift = .012 + .035 * (1 - z * z) * (.5 + .5 * np.cos(x * np.pi)) * .5 + .085 * abs(z)**7 * (1 - abs(x)**3) * (1 if z < 0 else .45) + .05 * abs(x)**8 * (1 - z**4)
        return (p[0], -lift + p[2], p[1] + 0)
    ob = mesh([curl(p) for p in v], q, uv, mat); faces['frente'] = [[Vector(curl(p)) for p in row] for row in top[::4, ::4]]
    ob.modifiers.new('e', 'EDGE_SPLIT')
    tape = material(.6, .3, None, noise((60, 180), 2.5, 14) * .7 + noise((60, 180), 1, 1) * .3, None, .00012, fixed=(1, .784, .044))
    for sx, sz, r in ((-1, 1, 44), (1, 1, -41), (-1, -1, -43), (1, -1, 45)):
        tv, tq, tuv, _ = leaf(.62, .2, 0, 62, 20, .0004)
        ends = np.abs(np.abs(tv[:, 0]) - .31) < 1e-6  # picotadas
        tv[:, 0] += ends * (np.round(tv[:, 1] / .01).astype(int) % 2) * .007
        m = Matrix.Translation((sx * (W / 2 - .06), 0, sz * (H / 2 - .06))) @ Matrix.Rotation(np.radians(r), 4, 'Y')
        w = place(np.stack([tv[:, 0], np.zeros(len(tv)), tv[:, 1]], 1), m)
        # A fita segue o papel até a borda e só depois desce para a parede.
        edge = np.minimum(W / 2 - np.abs(w[:, 0]), H / 2 - np.abs(w[:, 2]))
        base = np.array([curl((np.clip(p[0], -W / 2, W / 2), np.clip(p[2], -H / 2, H / 2), 0))[1] for p in w])
        w[:, 1] = base * np.clip(1 + edge / .1, 0, 1) - .005 + tv[:, 2]
        mesh(w, tq, tuv, tape)
    desk(True); light((-5.4, -3.6, 4.4), (0, 0, 0), 1.5, 2.4, num('key', 440)); light((4, -7, 0), (0, 0, 0), 4, 4, num('fill', 110))
    world(num('amb', .3)); camera((3.1, -15.5, -.5), (.05, 0, -.03), 86, RES, RES * 4 // 5)

{'embalagem': embalagem, 'cartao': cartao, 'cartaz': cartaz}[name]()

# ---------- fotos ----------

w, h = sc.render.resolution_x, sc.render.resolution_y
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_denoising = True; c.adaptive_threshold = .012; c.max_bounces = 6
sc.render.film_transparent = True; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'
if 'threads' in A: sc.render.threads_mode = 'FIXED'; sc.render.threads = int(A['threads'])
def shoot(v):
    for p in paints: p.default_value = v
    f = f'{out}/{name}-{v}.exr'; sc.render.filepath = f; t = time.time(); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; px = np.zeros(w * h * 4, np.float32); im.pixels.foreach_get(px); os.remove(f)
    print('foto', name, v, round(time.time() - t, 1), 's', flush=True)
    return px.reshape(h, w, 4)[::-1]
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055)**2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None)**(1 / 2.4) - .055)
ground = lin(np.array([int(DESK[i:i + 2], 16) for i in (0, 2, 4)]) / 255)
over = lambda p: p[..., :3] + ground * (1 - p[..., 3:])
white, black = over(shoot(1.0)), over(shoot(0.0))
light_ = np.clip((white - black).mean(-1), 0, None)
print('luz', name, 'p50/p99/max do papel', *[round(float(np.percentile(light_[light_ > .2], p)), 2) for p in (50, 99, 100)], 'canto', (srgb(black[3, 3]) * 255).round(1))
def save(a, what, mode):
    Image.fromarray((np.clip(srgb(a), 0, 1) * 255 + .5).astype('uint8'), mode).save(f'{out}/{name}-{what}.jpg', quality=int(num('q', 88)), optimize=True, progressive=True, subsampling=0)
save(black, 'sombra', 'RGB'); save(light_, 'luz', 'L')
bpy.context.view_layer.update()
grid = {k: [[[round(p.x, 4), round(1 - p.y, 4)] for p in (project(sc, sc.camera, q) for q in row)] for row in g] for k, g in faces.items()}
json.dump({'w': w, 'h': h, 'faces': grid}, open(f'{out}/{name}.json', 'w'), separators=(',', ':'))
