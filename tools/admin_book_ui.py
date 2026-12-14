"""Read-only 9-column inventory for the WARLAND journal, using form button bindings."""

def inspection(data,base,ui):
    ctrl,box,button,bind,gate,centered,image,linked,panel,view=(
        ui[k] for k in 'ctrl box button bind gate centered image linked panel view'.split())
    route=data['route']['controls']
    default=route[0]['normal@server_form.long_form']['bindings'][1]
    other="((#title_text - 'WL @ ') = #title_text)"
    default['source_property_name']='('+default['source_property_name']+' and '+other+')'
    route.append(ctrl('inspection@warland_book.inspection',{'bindings':gate('(not '+other+')')}))
    # Bedrock ActionFormData builds controls through the buttons factory.
    # A two-pixel row stride moves nine entries down exactly one 18px cell.
    # Only nine column templates are needed, regardless of stack count.
    slot=button(0,0,18,18,9)
    slot['controls'].pop()
    slot['controls'][0]['rest']=image('button_down',0,0,18,18)
    slot['controls'][1]['over']=image('button_gold_over',0,0,18,18)
    slot['controls'].append(ctrl('item',{**image('help',1,1,16,16,3),
        'bindings':[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')]}))
    slot['controls'].append(ctrl('count',{**centered('#form_button_text',0,9,17,9),
        'text_alignment':'right','color':[1,1,1],'font_scale_factor':.86,'layer':6,
        'bindings':[bind('#form_button_text')]}))
    data['inspect_slot']=slot
    placements=[]
    for col in range(9):
        marker='§'+str(col)+'§r'
        expr="(not ((#form_button_text - '"+marker+"') = #form_button_text))"
        placements.append(ctrl('cell'+str(col)+'@warland_book.inspect_slot',{
            'offset':[123+18*col,39-2*col],
            'bindings':slot['bindings']+[bind('#form_button_text'),view(expr)]}))
    for i,name in enumerate(['Volver','Actualizar','Ender','Mochila','Detalles']):
        index=42+min(i,2)
        action=ui['skin_button'](93,20)
        action['offset']=[11,81+min(i,2)*23-index*2]
        action['bindings'] += [bind('#form_button_text'),view("(#form_button_text = '"+name+"')")]
        placements.append(ctrl('action'+str(i),action))
    data['inspect_entry']={**box(0,0,306,2),'controls':placements}
    data['inspection']=panel(base+[
        ctrl('target',{**centered('#text',10,32,94,24),'font_scale_factor':.90,'bindings':linked("(#title_text - 'WL @ ')")}),
        ctrl('type',{**centered('#form_text',115,25,178,12),'color':[1,.79,.39],'bindings':[dict(binding_name='#form_text')]}),
        ctrl('guard',centered('§6Selecciona',9,60,96,12)),
        ctrl('slots',ui['actions'](0,0,306,174,'inspect_entry')),
        ctrl('guide',{**centered('Objeto → hueco en tu mochila',112,143,184,12),'font_scale_factor':.83})])
