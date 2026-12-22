"""Generate the 306 x 174 Bedrock journal. Form indices match bitacora.js."""
from pathlib import Path
import json

RP=Path(__file__).resolve().parents[1]/'packs/resource_packs/WARLAND_Cajero_RP'
UI=RP/'ui'
TEX='textures/ui/bitacora/'
pages=['Perfil','Misiones','Guía','Equipos','Parcelas','Ir al lobby']
icons=['face','quest','help','team','plot','sanctuary']
collection='form_buttons'
def write(name,data):
 (UI/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def ctrl(name,content):
 return {name:content}
def box(x,y,w,h,kind='panel',layer=1):
 return dict(type=kind,anchor_from='top_left',anchor_to='top_left',offset=[x,y],size=[w,h],layer=layer)
def image(name,x,y,w,h,layer=1):
 return {**box(x,y,w,h,'image',layer),'texture':name if name.startswith('textures/') else TEX+name,'bilinear':False,'keep_ratio':False}
def label(text,x,y,w,h,dark=False):
 return {**box(x,y,w,h,'label',5),'color':[.18,.115,.07] if dark else [1,.945,.84],'shadow':not dark,'text':text,'localize':False,'text_alignment':'left'}
def bind(name,alias=None):
 return dict(binding_name=name,binding_name_override=alias or name,binding_type='collection',binding_collection_name=collection)
def view(expr):
 return dict(binding_type='view',source_property_name=expr,target_property_name='#visible')
def gate(expr):
 return [dict(binding_name='#title_text'),view(expr)]
def button(x,y,w,h,i):
 press='button.menu_exit' if i==-1 else 'button.form_button_click'
 b={**box(x,y,w,h,'button',6),'default_control':'rest','hover_control':'over','pressed_control':'down','button_mappings':[dict(from_button_id='button.menu_select',to_button_id=press,mapping_type='pressed'),dict(from_button_id='button.menu_ok',to_button_id=press,mapping_type='focused')]}
 b.update(sound_name='random.click',sound_volume=1.0,sound_pitch=1.0)
 if i>=0:
  b.update(bindings=[dict(binding_type='collection_details',binding_collection_name=collection)])
 b['controls']=[ctrl(state,image('button_'+state,0,0,w,h)) for state in ('rest','over','down')]
 if i in range(6):
  active="(#title_text = 'WARLAND | "+pages[i]+"')"
  b['controls']+= [ctrl('focus',{**image('button_gold',0,0,w,h,2),'bindings':gate(active)}),
   ctrl('emblem',image(icons[i],5,3,16,16,4)),
   ctrl('tab',{**label(pages[i],26,7,w-28,10),'bindings':gate('(not '+active+')')}),
   ctrl('selected',{**label(pages[i],26,7,w-28,10,True),'bindings':gate(active)})]
 elif i in (6,7):
  if i==6:b['controls']=[ctrl(state,image('button_'+skin,0,0,w,h)) for state,skin in [('rest','gold'),('over','gold_over'),('down','gold_down')]]
  t=label('#form_button_text',1,6,w-2,11,i==6)
  t.update(bindings=[bind('#form_button_text')],text_alignment='center')
  b['controls'].append(ctrl('caption',t))
 elif i==-1:b['controls'].append(ctrl('quit',image('close',4,4,10,10,3)))
 else:
  b['controls'].append(ctrl('settings',image('admin',3,3,12,12,3)))
 return b

def delete_cross(x,y,size):
 # Use the same native button index and sound. The transparent hit area
 # remains wider than the glyph for touch and controller navigation.
 hit=button(x,y,size,size,9)
 hit['controls']=[]
 for state,width,tint in [('rest',14,[1,.25,.30]),('over',16,[1,.46,.5]),('down',12,[.87,.17,.20])]:
  inset=(size-width)//2
  hit['controls'].append(ctrl(state,{**image('close',inset,inset,width,width,4),'color':tint}))
 return hit

def linked(expr,src='#title_text'):
 return [dict(binding_name=src),dict(binding_type='view',source_property_name=expr,target_property_name='#text')]
def actions(x,y,w,h,name):
 return {**box(x,y,w,h,'stack_panel',4),'orientation':'vertical','factory':{'name':'buttons','control_ids':{'button':'warland_book.'+name}},'collection_name':collection,'bindings':[dict(binding_name='#form_button_contents',binding_name_override='#collection_length')]}
def skin_button(w,h):
 hit=button(0,0,w,h,9)
 hit['controls'].pop()
 icon=image('help',4,(h-16)//2,16,16,4)
 icon.update(keep_ratio=True)
 icon['bindings']=[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')]
 t={**label('#form_button_text',23,(h-9)//2,w-26,11),'bindings':[bind('#form_button_text')],'font_scale_factor':.90}
 # Reserve two 9 px lines inside the same hit target for longer material names.
 if h==19:t.update(offset=[23,0],size=[w-26,h])
 hit['controls']+=[ctrl('glyph',icon),ctrl('caption',t)]
 return hit
def panel(children):return dict(type='panel',size=[306,174],layer=3,controls=children)
def centered(t,x,y,w,h):return {**label(t,x,y,w,h),'text_alignment':'center'}
book_icons={'Guía':'help','Catálogo':'help','Fundamentos':'quest','Criaturas':'creature','Mis zonas':'plot','Armaduras':'textures/items/coraza_corona','Armas':'textures/items/warland_meteor_astral_spear','Materiales':'textures/items/lingote_brasa','Objetos':'craft','Mundos':'sanctuary','Progreso':'face','Miembros':'team','Equipo':'team','Parcelas':'plot','Invitar':'team','Invitaciones':'team','El Pasado':'sanctuary'}
book_icons.update({'Inventarios':'face','Administrar OP':'crown','Corazones':'life','Dimensiones':'sanctuary','Poderes de admin':'crown','Globales':'quest','Por descubrir':'help','Eliminar equipo':'team','Reiniciar ciclo':'team'})
book_icons.update({'Eventos': 'textures/ui/warland_venue/agenda/book', 'Forja astral': 'textures/ui/bitacora/event_smith_preview_npc', 'Deportes': 'textures/items/soccer_ball_classic'})
book_icons.update({'Línea del tiempo':'textures/items/clock_item','Biomas':'plot','WARLAND':'plot','Umbral':'viaje_umbral','Cuevas':'viaje_cuevas','Ventajas':'gift','Guardia':'life','Cosecha':'gift','Activar eventos':'quest'})
book_icons.update({'El Umbral':'viaje_umbral','Biomas del Umbral':'viaje_roots',
                   'Cuevas del Vacío':'viaje_cuevas','Criaturas del Umbral':'mob_jaw',
                   'Cajero':'textures/items/warcoins','Remache de asta':'textures/items/remache_asta',
                   'Plaza de los Dos Soles':'textures/items/soccer_ball_classic'})

def health_stall(data):
 # Salud has four products and an exit. Keep the full size buttons elsewhere.
 c=data['shop']['controls']
 offers=next(line['offers'] for line in c if 'offers' in line)
 health="(#title_text = 'WL $ Salud')"
 offers['bindings']+=gate("(not "+health+")")
 sales=actions(119,37,171,130,'health_offer')
 sales['bindings']+=gate(health)
 c.append(ctrl('health_offers',sales))
 title=next(line['title'] for line in c if 'title' in line)
 title['bindings']=gate("(not "+health+")")
 row=button(0,0,171,25,9)
 row['controls'].pop()
 row['controls']+=[ctrl('art',{**image('gift',5,3,19,19,4),'bindings':[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')]}),
   ctrl('text',{**label('#form_button_text',29,4,139,19),'font_scale_factor':.80,'bindings':[bind('#form_button_text')]})]
 data['health_offer']={**box(0,0,171,26),'controls':[
   ctrl('item',{**row,'bindings':row['bindings']+[bind('#form_button_text'),view("(not (#form_button_text = 'Cerrar'))")]}),
   ctrl('exit',{**button(0,1,171,23,7),'bindings':[dict(binding_type='collection_details',binding_collection_name=collection),bind('#form_button_text'),view("(#form_button_text = 'Cerrar')")]})]}
def extend(data,base,slots):
 original=data['route']['controls']
 normal=original[0]['normal@server_form.long_form']
 expr=normal['bindings'][1]['source_property_name']
 for tag,kind in [('WL > ','list'),('WL / ','reader'),('WL * ','card'),('WL ~ ','reference'),('WL ^ ','illustrated'),('WL % ','recipe'),('WL $ ','shop'),('WL ! ','purchase')]:
  plain="((#title_text - '"+tag+"') = #title_text)"
  expr='('+expr+' and '+plain+')'
  original.append(ctrl(kind+'@warland_book.'+kind,{'bindings':gate('(not '+plain+')')}))
  if kind=='recipe':
   from diagram_ui import diagrams
   diagrams(data,base,globals())
   continue
  heading={**centered('#text',10,121 if kind in ('card','reference','illustrated') else 84,96,27),'bindings':linked("(#title_text - '"+tag+"')"),'font_scale_factor':.93}
  c=base+[ctrl('heading',heading)]
  if kind=='shop':
   c+=[ctrl('shop_'+str(i),{**image(icon,38,35,40,40,3),'bindings':gate("(#title_text = 'WL $ "+title+"')")})
       for i,(title,icon) in enumerate([('Salud','life'),('Provisiones','gift'),('Estilo','crown')])]
   c+=[ctrl('balance',{**centered('#form_text',10,115,96,27),'bindings':[dict(binding_name='#form_text')]}),
       ctrl('title',centered('Mercado Suspendido',119,33,171,12)),
       ctrl('offers',actions(119,50,171,115,'offer'))]
   row=button(0,0,171,36,9)
   row['controls'].pop()
   row['controls']+=[ctrl('art',{**image('gift',7,6,24,24,4),'bindings':[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')]}),
    ctrl('text',{**label('#form_button_text',36,6,132,25),'font_scale_factor':.84,'bindings':[bind('#form_button_text')]})]
   data['offer']={**box(0,0,171,40),'controls':[
    ctrl('item',{**row,'bindings':row['bindings']+[bind('#form_button_text'),view("(not (#form_button_text = 'Cerrar'))")]}),
    ctrl('exit',{**button(0,2,171,23,7),'bindings':[dict(binding_type='collection_details',binding_collection_name=collection),bind('#form_button_text'),view("(#form_button_text = 'Cerrar')")]})]}
  elif kind=='purchase':
   c+=[ctrl('quote',{**label('#form_text',120,36,169,94),'font_scale_factor':.88,'bindings':[dict(binding_name='#form_text')]}),
       ctrl('choose',actions(0,0,306,174,'buy'))]
   data['buy']={**box(0,0,306,1),'controls':[
    ctrl('confirm',{**box(0,0,306,174),'bindings':[bind('#form_button_text'),view("(#form_button_text = 'Confirmar')")],
     'controls':[ctrl('article',{**image('gift',36,35,44,44,4),'bindings':[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')]}),
                 ctrl('hit',button(206,137,84,23,6))]}),
    ctrl('cancel',{**box(0,-1,306,174),'bindings':[bind('#form_button_text'),view("(#form_button_text = 'Cancelar')")],
                   'controls':[ctrl('hit',button(119,137,83,23,7))]})]}
  elif kind=='reader':
   # Long reports and two-line choices do not fit the small list sidebar.
   # Keep the title pinned. Both text and buttons live in one vertical flow,
   # so scrolling never inserts a fake button or changes a response index.
   # The desktop scrollbar leaves 265 units for the content.
   width=265
   body={**label('#form_text',0,0,width,'default'),'font_scale_factor':.9,
         'bindings':[dict(binding_name='#form_text')]}
   data['reader_body']={**box(0,0,width,'100%c','stack_panel'),'orientation':'vertical',
        'controls':[ctrl('text',body),ctrl('gap',box(0,0,width,5)),
                    ctrl('options',actions(0,0,width,'100%c','reader_option'))]}
   hit=skin_button(width,30)
   glyph=hit['controls'][-2]['glyph']
   glyph['bindings']+=[bind('#form_button_texture'),view("(not (#form_button_texture = ''))")]
   hit['controls'][-1]['caption'].update(offset=[24,2],size=[238,27],font_scale_factor=.84,
                                      text_alignment='left')
   data['reader_option']={**box(0,0,width,32),'controls':[ctrl('hit',hit)]}
   # Use the paper colour already on the inside of the journal.
   paper={**image('frame',6,25,294,143,2),'uv':[124,45],'uv_size':[1,1]}
   c=base+[ctrl('paper',paper),ctrl('mark',image('guide',14,28,16,16,4)),
        ctrl('title',{**centered('#text',32,26,245,20),'font_scale_factor':.91,
              'color':[1,.81,.46],'bindings':linked("(#title_text - 'WL / ')")}),
        ctrl('reader@common.scrolling_panel',{
         'anchor_from':'top_left','anchor_to':'top_left','offset':[16,48],'size':[276,115],
         'layer':5,'$show_background':False,'$scrolling_content':'warland_book.reader_body',
         '$scroll_size':[5,'100% - 4px'],'$scrolling_pane_size':['100% - 4px','100% - 2px'],
         '$scrolling_pane_offset':[2,0],'$scroll_bar_right_padding_size':[0,0]})]
  elif kind=='list':
   badge=[ctrl('symbol_'+str(i),{**image(glyph,37,36,42,42,3),'bindings':gate("(#title_text = 'WL > "+title+"')")}) for i,(title,glyph) in enumerate(book_icons.items())]
   rest="(not (#title_text = 'WL > Guía'))"
   for title in list(book_icons)[1:]:rest="("+rest+" and (not (#title_text = 'WL > "+title+"')))"
   c+=badge+[ctrl('badge',{**image('admin',37,36,42,42,3),'bindings':gate(rest)}),
       ctrl('aside',{**centered('#form_text',11,110,94,31),'bindings':[dict(binding_name='#form_text')],'font_scale_factor':.84}),
       ctrl('rows@common.scrolling_panel',{
        'anchor_from':'top_left','anchor_to':'top_left','offset':[114,27],'size':[183,135],
        'layer':5,'$show_background':False,'$scrolling_content':'warland_book.scroll_rows',
        '$scroll_size':[5,'100% - 4px'],'$scrolling_pane_size':['100% - 4px','100% - 2px'],
        '$scrolling_pane_offset':[2,0],'$scroll_bar_right_padding_size':[0,0]})]
  elif kind=='card':
   c+=[ctrl('description',{**label('#form_text',121,33,169,99),'font_scale_factor':.92,'bindings':[dict(binding_name='#form_text')]}),
       ctrl('rows',actions(0,0,306,174,'answer'))]
  elif kind in ('reference','illustrated'):
   # A separate form route keeps the confirmation and team editor layouts intact.
   # The first collection element holds fixed artwork and Back. The right page
   # scrolls its full text together with all available native destinations.
   c=[v for v in c if 'stick' not in v and 'heading' not in v]
   sheet=kind=='illustrated'
   title={**heading,'offset':[9,59 if sheet else 123],'size':[98,25]}
   if sheet:title['font_scale_factor']=.82
   c.append(ctrl('name_sheet' if sheet else 'name_plain',title))
   c+=[ctrl('artwork',actions(0,0,306,174,'sheet_art' if sheet else 'reference_art')),
       ctrl('reading@common.scrolling_panel',{
        'anchor_from':'top_left','anchor_to':'top_left','offset':[114,27],'size':[183,135],
        'layer':5,'$show_background':False,'$scrolling_content':'warland_book.reference_body',
        '$scroll_size':[5,'100% - 4px'],'$scrolling_pane_size':['100% - 4px','100% - 2px'],
        '$scrolling_pane_offset':[2,0],'$scroll_bar_right_padding_size':[0,0]})]
  data[kind]=panel(c)
 plain="((#title_text - 'WL + ') = #title_text)"
 normal['bindings']=gate('('+expr+' and '+plain+')')
 original.append(ctrl('editor@warland_book.editor',{'bindings':gate('(not '+plain+')')}))
 data['editor']={'type':'panel','controls':[{'fallback@warland_book.sheet':{}}]}
 # A removable plot uses one native action, with a noninteractive label
 # on the left and a dedicated hit rectangle on the right.
 delete="((#title_text = 'WL > Mis zonas') and (#form_button_texture = 'textures/ui/bitacora/close'))"
 def plot_only(expr):return [dict(binding_name='#title_text'),bind('#form_button_texture'),view(expr)]
 trash=delete_cross(149,0,19)
 data['entry']={**box(0,0,'100%',20),'controls':[
  ctrl('ordinary',{**box(0,0,168,19),'bindings':plot_only('(not '+delete+')'),'controls':[ctrl('hit',skin_button(168,19))]}),
  ctrl('zone',{**box(0,0,168,19),'bindings':plot_only(delete),'controls':[
   ctrl('caption',{**label('#form_button_text',2,1,144,18),'font_scale_factor':.80,'bindings':[bind('#form_button_text')]}),
   ctrl('delete',trash)]})]}
 data['scroll_rows']=actions(0,0,'100%','100%c','entry')
 emblem=image('help',28,26,60,56,4)
 emblem['bindings']=[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')]
 # Only an unlocked creature detail receives a strip. Keep thumbnails and locked silhouettes static.
 data['motion']={'anim_type':'flip_book','initial_uv':[0,0],'frame_count':20,'frame_step':102,'fps':6,'next':'@warland_book.motion'}
 still="((#form_button_texture - 'textures/ui/bitacora/motion_') = #form_button_texture)"
 def art_gate(expr):
  return [bind('#form_button_texture'),view(expr)]
 data['answer']={**box(0,0,306,1),'controls':[
   ctrl('first',{**box(0,0,306,174),'bindings':[bind('#form_button_text'),view("(not (#form_button_text = 'Confirmar'))")],'controls':[
    ctrl('illustration',{**box(0,0,306,174),'bindings':art_gate(still),'controls':[ctrl('static',emblem)]}),
    ctrl('creature',{**box(0,0,306,174),'bindings':art_gate('(not '+still+')'),'controls':[
      ctrl('preview',{**emblem,'size':[96,96],'offset':[10,23],'uv':'@warland_book.motion','uv_size':[102,102]})]}),
    ctrl('hit',button(118,139,85,21,7))]}),
   ctrl('second',{**box(0,-1,306,174),'bindings':[bind('#form_button_text'),view("(#form_button_text = 'Confirmar')")],'controls':[ctrl('hit',button(207,139,85,21,6))]})]}
 # Fixed artwork and the inline reader share the form collection.
 # Left leaf. One compact preview, heading and live 3x3 sheet. Keep the
 # text scroller and its dynamic width independent of the fixed artwork.
 # Different factories, one thumbnail per page. The formatted body is
 # only used for the scroller height. Never infer artwork from a colour code.
 from copy import deepcopy
 def back_art(children):
  return ctrl('book_back',{**box(0,0,306,174),'bindings':[bind('#form_button_text'),view("(#form_button_text = 'Volver')")],
   'controls':[ctrl('back',button(8,4,85,20,7)),*children]})
 ordinary=deepcopy(data['answer']['controls'][0]['first']['controls'][:2])
 ordinary[0]['illustration']['controls'][0]['static'].update(size=[80,80],offset=[18,33],keep_ratio=True)
 ordinary[1]['creature']['controls'][0]['preview']['offset']=[10,25]
 data['reference_art']={**box(0,0,306,1),'controls':[back_art(ordinary)]}
 art=[back_art([ctrl('picture',{**emblem,'size':[32,32],'offset':[42,26],'keep_ratio':True})])]
 places={'method':(1,82,35,19),'pick':(1,82,35,19),'station':(1,82,35,19),
  'input':(2,40,84,34),'fuel':(3,40,123,34),'alternate':(4,81,127,22),
  'origin':(2,24,88,66)}
 for i in range(9):places['g'+str(i)]=(2+i,18+i%3*27,84+i//3*27,25)
 for key in list(places):
  if key.startswith('g') or key in ('origin','input'):places[key+'_static']=places[key]
 for role,(idx,x,y,w) in places.items():
  plain=role.endswith('_static') or role in ('method','station','fuel','alternate')
  node=box(x,y-idx,w,w,layer=6) if plain else button(x,y-idx,w,w,9)
  icons=[ctrl('tile',image('diagram/slot',0,0,w,w,1))]
  if not plain:
   icons += [ctrl(st,image('diagram/'+skin,0,0,w,w,2)) for st,skin in [('rest','clear'),('over','hover'),('down','pressed')]]
  icons.append(ctrl('ingredient',{**emblem,'size':[w-6,w-6],'offset':[3,3]}))
  node['controls']=icons
  node['bindings']=node.get('bindings',[])+[bind('#form_button_text'),view("(#form_button_text = 'wl:"+role+"')")]
  art.append(ctrl(role,node))
 data['sheet_art']={**box(0,0,306,1),'controls':art}
 # One pixel per factory entry, just like the recipe diagram. The run
 # carries reset formatting codes for X/Y and the active-link flag.
 def present(key,source='#form_button_text'):
  return "(not (("+source+" - '§"+key+"') = "+source+"))"
 def gaps(keys,horizontal=False,body=False):
  source='#form_text' if body else '#form_button_text'
  binding=dict(binding_name=source) if body else bind(source)
  return [ctrl('gap_'+key,{**box(0,0,2**i if horizontal else 1,1 if horizontal else 2**i),
     'bindings':[binding,view(present(key,source))]}) for i,key in enumerate(keys)]
 # All long forms instantiate this template, even when the guide is hidden.
 # A content-sized button with a 100%-of-parent state image recursively
 # depends on itself. Use fixed-size underline pieces and text-only states.
 def fragment():
  return {**label('#form_button_text',0,1,166,10),'bindings':[bind('#form_button_text')]}
 plain=fragment()
 plain['bindings'].append(view("(not "+present('l')+")"))
 term=button(0,0,'100%c',13,9)
 term['bindings'] += [bind('#form_button_text'),view(present('l'))]
 underline={**box(0,11,'100%c',1,'stack_panel',6),'orientation':'horizontal','controls':[
  ctrl('line_'+key,{**image('color_6',0,0,1<<i,1,1),
                    'bindings':[bind('#form_button_text'),view(present(key))]})
  for i,key in enumerate('ghijmnpq')]}
 term['controls']=[ctrl('underline',underline)]
 for state,tint in [('rest',[1,.84,.43]),('over',[1,1,.94]),('down',[1,.64,.25])]:
  # A fixed origin keeps these overlays out of the hit width. The text
  # itself fits the same 166 px line as the plain fragments.
  term['controls'].append(ctrl(state,{**box(0,0,1,12),'controls':[
   ctrl('word',{**fragment(),'color':tint})]}))
 run={**box(0,0,166,13,'stack_panel'),'orientation':'horizontal',
    'controls':gaps('01234567',True)+[ctrl('plain',plain),ctrl('link',term)]}
 placement={**box(0,0,166,'100%c','stack_panel'),'orientation':'vertical',
    'bindings':[bind('#form_button_text'),view(present('r'))],
    'controls':gaps('89abcdefo')+[ctrl('run',run)]}
 data['reference_entry']={**box(0,0,166,1),'controls':[ctrl('placement',placement)]}
 data['reference_body']={**box(0,0,166,'100%c','stack_panel'),'orientation':'vertical','controls':[
    ctrl('links',actions(0,0,166,'100%c','reference_entry')),*gaps('012345678',body=True)]}
 for i,(title,glyph) in enumerate(zip(['Tiempo','Bajas PvP','Criaturas','Muertes','Warcoins','Corazones'],['clock','duel','creature','skull','coin','life'])):
  prefix='§'+str(i)+'§r'
  x=118+(i%2)*89;y=[76,107,45][i//2]
  badge=image(glyph,5,3,12,12,3)
  if glyph=='coin':badge['texture']='textures/ui/warland_personal/coin'
  value={**label('#form_button_text',7,16,75,11),'bindings':[bind('#form_button_text')],'font_scale_factor':.9}
  slots.append(ctrl('stat'+str(i),{**box(x,y-i-9,85,29),'bindings':[bind('#form_button_text'),view("(not ((#form_button_text - '"+prefix+"') = #form_button_text))")],
    'controls':[ctrl('bg',image('button_down',0,0,85,29)),ctrl('badge',badge),
                ctrl('key',{**label('§6'+title,20,5,63,10),'font_scale_factor':.85}),ctrl('number',value)]}))
 # Native text input owns keyboard focus. The action form still handles
 # coloured previews and the palette. No second text field behind the modal.

def build():
 defs=json.loads((UI/'_ui_defs.json').read_text())
 if 'ui/warland_book.json' not in defs['ui_defs']:defs['ui_defs'].append('ui/warland_book.json')
 write('_ui_defs.json',defs)
 server=json.loads((UI/'server_form.json').read_text())
 server['main_screen_content']['controls'][0]['server_form_factory']['control_ids']['long_form']='@warland_book.route'
 server['main_screen_content']['controls'][0]['server_form_factory']['control_ids']['custom_form']='@warland_cash.dispatch'
 write('server_form.json',server)
 children=[ctrl('wood',image('frame',0,0,306,174)),
  ctrl('word',image('logo',111,5,84,17,3)),
  ctrl('stick',image('stick',8,5,17,17,3)),ctrl('close',button(281,5,18,18,-1))]
 # Bedrock assigns a form index only to instances created by its buttons
 # factory. Offset each one-pixel row back to the shared page origin.
 slots=[]
 def slot(i,key,labels,controls):
  tests=["(#form_button_text = '"+s+"')" for s in labels]
  expr=tests[0]
  for test in tests[1:]:expr='('+expr+' or '+test+')'
  slots.append(ctrl(key,{**box(0,-i,306,174),'bindings':[bind('#form_button_text'),view(expr)],'controls':controls}))
 for i in range(6):slot(i,'tab'+str(i),[pages[i]],[ctrl('hit',button(8,27+i*23,99,22,i))])
 hero=image('lobby',118,33,174,56,3)
 hero.update(bindings=[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')])
 preview=ctrl('preview',{**hero,'bindings':hero['bindings']+gate("(not (#title_text = 'WARLAND | Perfil'))")})
 slot(6,'primary',['Actualizar','Ver en HUD','Ocultar avance','Uso personal','Asegurar','Ver límites aquí','Crear equipo','Miembros','Progreso','Abrir guía'],[preview,ctrl('hit',button(207,139,85,21,6))])
 slot(6,'travel',['Viajar'],[ctrl('preview',image('lobby',118,33,174,56,3)),ctrl('hit',button(207,139,85,21,6))])
 slot(6,'delete_plot',['Eliminar'],[preview,ctrl('hit',delete_cross(272,139,20))])
 slot(7,'secondary',['Globales','Mis zonas','Gestionar','Invitaciones','Volver','Cancelar'],[ctrl('hit',button(118,139,85,21,7))])
 slot(8,'admin',['Administración'],[ctrl('hit',button(257,5,18,18,8))])
 children.append(ctrl('summary',{**label('#form_text',119,95,173,43),'bindings':[dict(binding_name='#form_text')]+gate("(not (#title_text = 'WARLAND | Perfil'))")}))
 children.append(ctrl('profile',{**centered('#form_text',118,29,174,14),'color':[1,.79,.39],'bindings':[dict(binding_name='#form_text')]+gate("(#title_text = 'WARLAND | Perfil')")}))
 children.append(ctrl('journal_actions',{**box(0,0,306,174,'stack_panel',4),'orientation':'vertical',
  'factory':{'name':'buttons','control_ids':{'button':'warland_book.action'}},
  'collection_name':collection,'bindings':[dict(binding_name='#form_button_contents',binding_name_override='#collection_length')]}))
 match="((#title_text - 'WARLAND | ') = #title_text)"
 data={'namespace':'warland_book','route':{'type':'panel','size':[0,0],'controls':[{'normal@server_form.long_form':{'bindings':gate(match)}},{'book@warland_book.sheet':{'bindings':gate('(not '+match+')')}}]},'sheet':{'type':'panel','size':[306,174],'layer':3,'controls':children},'action':{**box(0,0,306,1),'controls':slots}}
 extend(data,children[:4],slots)
 from admin_book_ui import inspection
 inspection(data,children[:4],globals())
 # One routing key for every team prompt. Do not combine localized title
 # tests with and/or: an unresolved binding can leave the gray form visible.
 # Non-team forms live on the opposite side of the same comparison.
 other="((#title_text - 'WL_TEAM|') = #title_text)"
 nonnumber="((#title_text - 'WL_VALUE|') = #title_text)"
 ordinary="((#title_text - 'WL_CASH_WITHDRAW') = #title_text)"
 cash=json.loads((UI/'warland_cash.json').read_text(encoding='utf8'))
 forms=cash['dispatch']['controls']
 def branch(expr):
  return {'visible':False,'bindings':gate(expr)}
 forms[:]=[
   ctrl('other',{'type':'panel','size':[0,0],**branch(other),'controls':[
    ctrl('input_choice',{'type':'panel','size':[0,0],**branch(ordinary),'controls':[
     ctrl('standard@server_form.custom_form',branch(nonnumber)),
     ctrl('amount@warland_book.value_editor',branch('(not '+nonnumber+')'))]}),
    ctrl('cash@warland_cash.withdraw',{'ignored':'$pocket_screen'}),
    ctrl('cash_compact@warland_cash.withdraw_compact',{'ignored':'(not $pocket_screen)'})]}),
   ctrl('team@warland_book.name_editor',branch('(not '+other+')'))]
 from inventory_sprites import inventory_images
 inventory_images(data,cash)
 write('warland_cash.json',cash)
 field=dict(cash['quantity_input@common.text_edit_box'])
 field.pop('$text_edit_box_text_type',None)
 field.update({'size':[171,27],'max_length':80,'$font_size':'normal','$text_alignment':'left'})
 data['team_field@common.text_edit_box']=field
 accept=button(119,137,171,22,-1)
 for mapping in accept['button_mappings']:mapping['to_button_id']='button.submit_custom_form'
 accept['controls'][-1]=ctrl('submit',centered('Elegir color',0,7,171,11))
 # Modal keyboard and action buttons use separate native collections.
 data['name_editor']=panel(children[:4]+[
  ctrl('team',image('team',42,29,32,32,4)),
  ctrl('heading',{**centered('#text',10,62,96,18),'font_scale_factor':.86,'bindings':linked("(#title_text - 'WL_TEAM|')")}),
  ctrl('art',image('teams',119,32,170,43,3)),
  ctrl('field_hint',{**centered('Nombre · 3 a 20 caracteres',119,80,171,12)}),
  ctrl('field',{**box(119,96,171,27,'stack_panel',7),'orientation':'vertical','collection_name':'custom_form',
     'controls':[ctrl('input@warland_book.team_field',{'collection_index':0})]}),
  ctrl('submit',accept)])
 # One numeric field, one collection index. Keep native keyboard and submit.
 from copy import deepcopy
 apply=deepcopy(accept)
 apply['controls'][-1]=ctrl('submit',centered('Aplicar',0,7,171,11))
 data['value_editor']=panel(children[:4]+[
  ctrl('dial',image('clock',37,47,42,42,4)),
  ctrl('heading',centered('Programación',9,97,98,14)),
  ctrl('hint',{**centered('#text',119,40,171,28),'bindings':linked("(#title_text - 'WL_VALUE|')")}),
  ctrl('field',{**box(119,79,171,27,'stack_panel',7),'orientation':'vertical','collection_name':'custom_form',
     'controls':[ctrl('input@warland_book.team_field',{'collection_index':0,'max_length':9})]}),
  ctrl('submit',apply)])
 from journey_notice_ui import add_notice
 add_notice(data,globals())
 health_stall(data)
 write('warland_book.json',data)
if __name__=='__main__':
 from bitacora_sprites import build as sprites
 from journal_portraits import run as portraits
 sprites(RP/TEX)
 import runpy
 runpy.run_path(str(Path(__file__).with_name('journal_art.py')))
 portraits()
 build()
