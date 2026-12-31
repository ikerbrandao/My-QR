# Simula uma embalagem que para em pé: frente, verso e fundo sanfonado, planos e soldados
# nas bordas, inflados até o papel achar a própria forma. Medidas em decímetros.
# Uso: python saco.py saco.npz   (leva perto de um minuto)
import sys

import bpy
import numpy as np

W, H, GUSSET, STEP = 1.5, 2.2, 0.40, 0.02
nx, ny, ng = round(W / STEP), round(H / STEP), round(GUSSET / STEP)
SIDE, TOP = round(.075 / STEP), round(.17 / STEP)  # largura das soldas
GAP, OPEN = 0.012, 0.16                            # folga inicial e abertura do pé
FRAMES, PRESSURE = 40, 1.3

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
start, flat, uvs, index = [], [], [], {}

def vertex(key, pos, rest, uv):
    if key not in index:
        index[key] = len(start); start.append(pos); flat.append(rest); uvs.append(uv)
    return index[key]
def x(i): return -W / 2 + i * STEP
def welded(i): return i <= SIDE or i >= nx - SIDE
def across(i): return abs(x(i)) / (W / 2 - SIDE * STEP)
def seam(i): return 0.05 + (GUSSET - 0.05) * min(1, across(i))**3.2  # a solda curva do fundo
def spread(i): return 0 if welded(i) else OPEN * max(0, 1 - across(i)**2)

def panel(side):
    def at(i, j):
        z, uv = j * STEP, (i / nx, j / ny)
        if welded(i) or j >= ny - TOP: return vertex(('solda', i, j), (x(i), 0, z), (x(i), 0, z), uv)
        y = side * (GAP + spread(i) * max(0, 1 - z / 1.2))
        return vertex((side, i, j), (x(i), y, z), (x(i), side * GAP, z), uv)
    return at
front, back = panel(-1), panel(1)

def gusset(side):
    outer = front if side < 0 else back
    def at(i, k):
        z, base = k * STEP, seam(i)
        if welded(i) or z <= base: return outer(i, k)
        r = (z - base) / (GUSSET - base) if GUSSET > base else 1
        y = side * (GAP + spread(i) * max(0, 1 - base / 1.2))
        up = base + np.sqrt(max(0, (z - base)**2 - (y * r)**2)) * (1 if GUSSET - base > abs(y) else .3)
        if k == ng: return vertex(('dobra', i), (x(i), 0, up), (x(i), 0, z), (.5, -1))
        return vertex(('fundo', side, i, k), (x(i), y * (1 - r), up), (x(i), side * GAP * .5, z), (.5, -1))
    return at

faces, seen = [], set()
for at, rows, flip in ((front, ny, False), (back, ny, True), (gusset(-1), ng, True), (gusset(1), ng, False)):
    for i in range(nx):
        for j in range(rows):
            q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
            if tuple(sorted(q)) in seen: continue
            seen.add(tuple(sorted(q))); faces.append(q[::-1] if flip else q)

me = bpy.data.meshes.new('saco'); me.from_pydata([tuple(map(float, v)) for v in flat], [], faces); me.update()
ob = bpy.data.objects.new('saco', me); scene.collection.objects.link(ob)
ob.shape_key_add(name='plano'); opened = ob.shape_key_add(name='aberto')
for i, v in enumerate(start): opened.data[i].co = v
opened.value = 1
press, pin = ob.vertex_groups.new(name='pressao'), ob.vertex_groups.new(name='boca')
for key, i in index.items():
    weld = key[0] == 'solda'
    press.add([i], 0 if weld else float(np.clip(1 - .72 * start[i][2] / H, 0, 1)), 'REPLACE')  # o conteúdo pesa embaixo
    if weld and key[2] >= ny - TOP + 1: pin.add([i], 1.0, 'REPLACE')

mod = ob.modifiers.new('tecido', 'CLOTH'); c = mod.settings
c.quality, c.mass, c.air_damping = 9, .25, 6
c.tension_stiffness = c.compression_stiffness = 120; c.shear_stiffness = 30
c.bending_model, c.bending_stiffness, c.bending_damping = 'ANGULAR', 2.5, 2
c.tension_damping = c.compression_damping = c.shear_damping = 25
c.use_pressure, c.uniform_pressure_force, c.vertex_group_pressure = True, PRESSURE, 'pressao'
c.vertex_group_mass, c.pin_stiffness = 'boca', 1
c.rest_shape_key = me.shape_keys.key_blocks['plano']
c.effector_weights.gravity = 0
mod.collision_settings.use_collision = False
scene.frame_end = mod.point_cache.frame_end = FRAMES
for f in range(1, FRAMES + 1): scene.frame_set(f)
done = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
np.savez(sys.argv[1], co=np.array([v.co for v in done.vertices]), faces=np.array(faces), uv=np.array(uvs),
         front=np.array([[front(i, j) for i in range(nx + 1)] for j in range(ny + 1)]))
