"""A single native form-button factory, independent of item names and language."""
def diagrams(data,base,ui):
    box,ctrl,image,button,actions,bind,view,panel=(ui[k] for k in 'box ctrl image button actions bind view panel'.split())
    # The server sends one action per position, including placeholders. Each
    # factory entry advances a pixel vertically. Cancel that stride by index.
    places={'back':(0,8,4,24,20,4),'out':(1,213,63,60,60,7),
            'method':(2,151,45,42,42,2),'pick':(2,151,45,42,42,2),'station':(2,151,45,42,42,2),
            'origin':(3,45,55,76,76,4),'origin_static':(3,45,55,76,76,4),
            'input':(3,62,36,42,42,5),'fuel':(4,62,108,42,42,5),
            'alternate':(5,155,120,34,34,1)}
    for j in range(9):
        places['g'+str(j)]=(j+3,30+j%3*36,40+j//3*36,34,34,4)
        places['g'+str(j)+'_static']=places['g'+str(j)]
    places['input_static']=places['input']
    cells=[]
    for role,(idx,x,y,w,h,pad) in places.items():
        icon=image('help',pad,pad,w-2*pad,h-2*pad,5)
        icon['bindings']=[bind('#form_button_texture','#texture'),bind('#form_button_texture_file_system','#texture_file_system')]
        if role in ('method','station','alternate','fuel') or role.endswith('_static'):
            node=box(x,y-idx,w,h,layer=6)
            node['controls']=[]
        else:
            node=button(x,y-idx,w,h,9)
            node['controls']=[ctrl(state,image('diagram/'+skin,0,0,w,h,2)) for state,skin in
                [('rest','clear'),('over','hover'),('down','pressed')]]
        node['controls'].append(ctrl('icon',icon))
        node['bindings']=node.get('bindings',[])+[bind('#form_button_text'),view("(#form_button_text = '"+role+"')")]
        cells.append(ctrl(role,node))
    data['diagram_entry']={**box(0,0,306,1),'controls':cells}
    sheets=[]
    for mode in ('grid','heat','blast','both','source'):
        kinds=['grid','grid2','grid3','grid4','grid6','grid9'] if mode=='grid' else [mode]
        for kind in kinds:
            bg=image('diagram/'+kind,0,0,306,174)
            bg['bindings']=[dict(binding_name='#form_text'),view("(#form_text = '"+kind+"')")]
            sheets.append(ctrl('sheet_'+kind,bg))
    data['recipe']=panel(sheets+[base[1],base[3],ctrl('cells',actions(0,0,306,174,'diagram_entry'))])
