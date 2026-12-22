"""Full-screen, player-local preflight. All motion runs on the client in JSON UI.

The 640 x 360 coordinates are the design space, not a fixed GUI size.
The factory always receives the two original server choices in their original order.
"""

def percent(value, base):
    return f'{value * 100 / base:.5f}'.rstrip('0').rstrip('.')+'%'

def xy(x,y):
    return [percent(x,640),percent(y,360)]

def add_notice(data,ui):
    ctrl,actions,button,bind,view,gate=[ui[k] for k in
        ('ctrl','actions','button','bind','view','gate')]
    tex=ui['TEX']
    title='WARLAND · Antes de empezar'
    route=data['route']
    route['size']=['100%','100%']
    routes=route['controls']
    expr=routes[0]['normal@server_form.long_form']['bindings'][1]
    expr['source_property_name']="("+expr['source_property_name']+" and (not (#title_text = '"+title+"')))"
    routes.append(ctrl('notice@warland_book.notice',{'visible':False,'bindings':gate("(#title_text = '"+title+"')")}))
    def track(name,kind,steps,easing='in_out_sine',repeat=None):
        # A constant first segment delays a property without a one-frame flash.
        ref='notice_'+name+'_'+kind
        for i,(duration,a,b) in enumerate(steps):
            entry=dict(anim_type=kind,easing=easing,duration=round(duration,6),**{'from':a,'to':b})
            if i+1<len(steps):
                entry['next']='@warland_book.'+ref+str(i+1)
            elif repeat is not None:
                entry['next']='@warland_book.'+ref+str(repeat)
            data[ref+str(i)]=entry
        return '@warland_book.'+ref+'0'
    def reveal(name,start,length):
        return track(name,'alpha',[(start,0,0),(length,0,1)])
    def motion(name,kind,hold,span,a,b):
        return track(name,kind,[(hold,xy(*a),xy(*a)),(span,xy(*a),xy(*b))])
    def bitmap(name,size,offset,layer=2):
        path=tex+('journey' if name=='journey' else 'aviso/'+name)
        if not (ui['RP']/(path+'.png')).is_file():
            raise FileNotFoundError(path+' (regenerate with tools/notice-art/render.cjs)')
        return dict(type='image',texture=path,size=size,offset=offset,layer=layer,
                    bilinear=False,keep_ratio=False,anchor_from='center',anchor_to='center')
    def layer(name,x,y,w,h,z=2):
        return bitmap(name,xy(w,h),xy(x-320,y-180),z)
    def phase(name,asset,x,y,w,h,start,duration,z=4):
        graphic=layer(asset,x,y,w,h,z)
        cue={**graphic,'alpha':reveal(name,start,duration)}
        animated.append(ctrl(name,cue))
        review.append(ctrl(name,graphic))
        return cue
    from pathlib import Path
    import json
    atlas=json.loads(Path(__file__).with_name('notice-art').joinpath('atlas.json').read_text('utf8'))
    def pose(name,image,index):
        d=atlas[name]
        assert 0<=index<d['n']
        image.update(uv=[index%d['cols']*d['w'],index//d['cols']*d['h']],
                     uv_size=[d['w'],d['h']])
    def book_row(name,first,count):
        d=atlas[name]
        key='notice_'+name+'_uv_'+str(first)
        entry=dict(anim_type='flip_book',fps=d['fps'],frame_count=count,frame_step=d['w'],
                   initial_uv=[0,first//d['cols']*d['h']])
        assert first%d['cols']==0 and 0<count<=d['cols'] and first+count<=d['n']
        data[key]=entry
        return '@warland_book.'+key,entry
    def panel(name,x,y,w,h,start,duration,z):
        box=phase(name,name,x,y,w,h,start,duration,z)
        pose(name,review[-1][name],atlas[name]['rest'])
        for key in ('texture','bilinear','keep_ratio'):
            del box[key]
        box.update(type='panel',propagate_alpha=True,controls=[])
        return box
    def emblem(name,x,y,w,h,start):
        box=panel(name,x,y,w,h,start,.42,5)
        d=atlas[name]
        cols=d['cols']
        # Assembly is transient. Use fixed UVs with a short overlap so the
        # underlying piece never blinks at a tick boundary. No second pass.
        step=.86/cols
        for i in range(0,cols-1,2):
            t=start+i*step
            end=start+min(cols-1,i+2)*step
            k=name+'_pose_'+str(i)
            r=bitmap(name,['100%','100%'],[0,0],1)
            pose(name,r,cols+i)
            r['alpha']=window(k,t,t+.025,end+.025,end+.05)
            box['controls'].append(ctrl(k,r))
        idle=bitmap(name,['100%','100%'],[0,0],2)
        ref,run=book_row(name,0,cols)
        run['next']=ref
        idle.update(uv=ref,uv_size=[d['w'],d['h']],alpha=reveal(name+'_idle',start+(cols-1)*step,.025))
        box['controls'].append(ctrl('idle',idle))
        return box
    def ramp(a,b,t):
        u=min(1,max(0,(t-a)/(b-a)))
        return u*u*(3-2*u)
    def settle(t):
        return 1-(1-min(1,max(0,t)))**3
    def span(a,b,count=6):
        return [round(a+i*(b-a)/count,6) for i in range(count+1)]
    def curve(name,kind,times,fn):
        keys=sorted(set([0,*times]))
        pieces=[(round(b-a,6),fn(a),fn(b)) for a,b in zip(keys,keys[1:])]
        return track(name,kind,pieces,'linear')
    animated=[]
    review=[]
    def transient(name,asset,x,y,w,h,z=2):
        r=layer(asset,x,y,w,h,z)
        animated.append(ctrl(name,r))
        return r
    def window(name,a,b,c,d,level=1):
        return track(name,'alpha',[(a,0,0),(b-a,0,level),(c-b,level,level),(d-c,level,0)])
    sky=bitmap('journey',['100%','100%'],[0,0],1)
    sky.update(alpha=track('sky','alpha',[(1.7,0,1)]))
    background=[ctrl('night',bitmap('night',['100%','100%'],[0,0],0)),ctrl('sky',sky)]
    def sky_layer(name,x,y,w,h,z,alpha):
        r=layer(name,x,y,w,h,z)
        r.update(alpha=alpha)
        background.append(ctrl(name,r))
        return r
    sky_layer('glow',320,180,640,360,2,track('glow','alpha',[(1,0,1),(1.1,1,1),(2.1,1,.64)]))
    shafts=sky_layer('shafts',320,180,660,360,2,reveal('shafts',.45,2.55))
    shafts['offset']=motion('shafts','offset',.45,14.55,(-8,0),(8,0))
    for name,x,y,w,h,t,d in [('light_left',88,180,176,360,5.56,1.97),('light_right',552,180,176,360,10.28,1.54),('light_sky',320,55,424,110,7.23,.7)]:
        sky_layer(name,x,y,w,h,2,reveal(name,t,d))
    for name,speed in [('dust',5.48),('dust_far',2.62)]:
        r=sky_layer(name,320,180,640,720,3,reveal(name,.05,1.27))
        r['offset']=track(name,'offset',[(round(360/speed,3),xy(0,180),xy(0,-180))],'linear')
        data['notice_'+name+'_offset0']['next']=r['offset']
    sky_layer('rim',320,180,640,360,3,track('rim','alpha',[(.28,0,0),(1.79,0,.8)]))
    sky_layer('rim_long',320,180,640,360,3,track('rim_long','alpha',[(4,0,0),(5,0,.8)]))
    dawn=transient('dawn','dawn',320,180,288,288)
    pose('dawn',dawn,26)
    dawn['size']=curve('dawn','size',span(0,1.46,14),
                       lambda t:xy(*([max(1,288*settle(ramp(0,1.46,t)))]*2)))
    dawn['alpha']=window('dawn',.001,1.46,2.2,4.15)
    transient('aura','gold',320,180,586,164)['alpha']=track('aura','alpha',[(1.46,0,.18),(.74,.18,.18),(1.95,.18,0)])
    ray=transient('horizon','horizon',320,180,640,4,3)
    ray.update(alpha=track('horizon','alpha',[(.53,1,1),(.39,1,0)]),
               size=curve('horizon','size',span(0,.83),lambda t:xy(max(1,640*settle(t/.83)),4)))
    for name,asset,x,y,w,t,z in [('spark','spark',320,180,640,.48,3),('flash','cool',320,145,640,7.59,3),('finish','spark',320,311,588,13.33,10)]:
        r=transient(name,asset,x,y,w,80,z)
        r['alpha']=curve(name,'alpha',span(max(0,t-.68),t+.68,14),lambda v:round(2.71828**(-((v-t)/.27)**2),5) if v>0 and v<t+.679 else 0)
    for name,x,y,w,h,t in [('nova',320,180,608,324,.37),('rise',320,157,392,208,3.76),
                        ('wave',320,137,608,324,7.52),('ember',521,135,352,192,10.47)]:
        r=transient(name,name,x,y,w,h,3)
        # Never let a burst restart over the following column.
        pose(name,r,5)
        r['size']=curve(name,'size',span(t,t+1.82,12),lambda v:
                        xy(*[length*(.04+1.63*settle((v-t)/1.82)) for length in (w,h)]))
        r['alpha']=curve(name,'alpha',[t,t+.08,t+.32,t+.62,t+1,t+1.8],
                         lambda v:round(ramp(t,t+.08,v)*(1-ramp(t+.08,t+1.8,v))**3,5))
    for sign in [-1,1]:
        for title,cy,size,radius,start,duration,last,z in [('point',180,11,275,0,.83,1.35,3),
                    ('top',293,11,173,13.26,1.29,14.99,11),('base',325,9,173,13.26,1.29,14.75,11)]:
            name=title+('_l' if sign<0 else '_r')
            p=transient(name,'pin',320,cy,size,size,z)
            p.update(offset=curve(name,'offset',span(start,start+duration),lambda t:xy(sign*radius*settle((t-start)/duration),cy-180)),
                     alpha=window(name,max(.001,start),start+(.42 if not start else .04),start+.78,last))
    sunset=transient('sunset','sunset',320,177,492,120,3)
    sunset.update(alpha=reveal('sunset',.75,1.05),offset=motion('sunset','offset',2.34,1.52,(0,-3),(0,-120)))
    fog=transient('fog','fog',320,160,244,216,3)
    fog.update(alpha=window('fog',3.43,3.83,5.71,7.24),offset=curve('fog','offset',span(5.71,7.24,16),lambda t:xy(-201*ramp(5.71,7.24,t),-20-21*ramp(5.71,7.24,t))))
    def lift(t):
        return ramp(1.96,3.38,t)
    def scale(t):
        return 1-(1-4.85/8.55)*lift(t)
    times=span(1.96,3.38,16)
    # One parent moves the whole word. Glyphs are fixed crops, never a film.
    warm=transient('warm','gold',320,180,667,154,4)
    warm.update(offset=curve('warm','offset',times,lambda t:xy(0,-140*lift(t))),
                size=curve('warm','size',times,lambda t:xy(667*scale(t),154*scale(t))),
                alpha=track('warm','alpha',[(.48,0,0),(1.27,0,.17)]))
    ornament=transient('flourish','flourish',320,180,392,110,5)
    ornament.update(alpha=window('flourish',.48,1.65,1.96,3.38),
                    offset=warm['offset'],size=curve('flourish','size',span(.48,1.75)+times,lambda t:xy(max(1,392*settle((t-.48)/1.27))*scale(t),110*scale(t))))
    word=panel('word',320,40,400*scale(4),108*scale(4),.48,.04,6)
    word.update(offset=warm['offset'],size=curve('word','size',times,lambda t:xy(400*scale(t),108*scale(t))))
    # Column boundaries lie in transparent gutters in both 400 x 108 plates.
    cuts=[0,54,112,171,229,287,346,400]
    for i,(lo,hi) in enumerate(zip(cuts,cuts[1:])):
        name='letter_'+str(i)
        start=.48+.097*abs(i-3)
        x=percent((lo+hi)/2-200,400)
        glyph=bitmap('word',[percent(hi-lo,400),'100%'],[x,0],1)
        glyph.update(uv=[lo,0],uv_size=[hi-lo,108],
                     offset=curve(name,'offset',span(start,start+.71),
                                  lambda t:[x,percent(17.955*(1-settle((t-start)/.71)),108)]),
                     alpha=track(name,'alpha',[(start,0,0),(.71,0,1)],'linear'))
        word['controls'].append(ctrl(name,glyph))
        # Keep the normal letter fully opaque under the moving reflection.
        peak=1.09+(8.5+6.83*i)/51
        glimmer=bitmap('word',glyph['size'],[x,0],2)
        glimmer.update(uv=[400+lo,0],uv_size=[hi-lo,108],alpha=track(
            name+'_gleam','alpha',[(peak-.17,0,0),(.17,0,.79),(.17,.79,0),(7.36,0,0)],repeat=1))
        word['controls'].append(ctrl(name+'_gleam',glimmer))
    phase('under','under',320,74,448,20,3.4,.76,6)
    phase('left','rule',220,177,8,170,6.2,.86)
    phase('right','rule',421,177,8,170,9.5,1.06)

    for i,(name,begin,x,width,lines) in enumerate([('video',3.43,119,120,2),('audio',7.12,320,176,3),('warning',10.12,521,120,2)]):
        def hero(t):
            if i==0:
                return 1-ramp(5.71,7.24,t)
            if i==1:
                return .56*ramp(7.12,7.48,t)*(1-ramp(7.80,9.83,t))
            return 0
        def xpos(t):
            return (201*hero(t) if i==0 else 0)+x-320
        def mag(t):
            return (1+.27*hero(t)+(.016 if i==1 else 0))*(.63+.37*settle((t-begin)/.86))
        def ypos(t):
            return -41+hero(t)*21+7*(1-settle((t-begin)/.86))
        changes=[span(5.71,7.24,16),span(7.12,7.48,4)+span(7.8,9.83,9),[]][i]
        marks=span(begin,begin+.86)+changes
        symbol=emblem(name,x,139,width*mag(20),120*mag(20),begin)
        symbol.update(offset=curve(name,'offset',marks,lambda t:xy(xpos(t),ypos(t))),
                      size=curve(name,'size',marks,lambda t:xy(width*mag(t),120*mag(t))))
        if i==1:
            meter=phase('levels','levels',320,139+9*mag(20),24*mag(20),30*mag(20),begin+.18,.43,6)
            d=atlas['levels']
            pose('levels',review[-1]['levels'],d['rest'])
            bars=[book_row('levels',j,min(d['cols'],d['n']-j)) for j in range(0,d['n'],d['cols'])]
            for j,(_,entry) in enumerate(bars):
                entry['next']=bars[(j+1)%len(bars)][0]
            meter.update(uv=bars[0][0],uv_size=[d['w'],d['h']])
            meter.update(offset=curve('levels','offset',marks,lambda t:xy(0,ypos(t)+9*mag(t))),
                         size=curve('levels','size',marks,lambda t:xy(24*mag(t),30*mag(t))))
        # Preserve the original raster glyphs. Crop each row independently so
        # each one can arrive and settle at its own instant.
        for j in range(lines+1):
            part=name+('_text' if j==0 else '_line_'+str(j))
            a,d=(begin+.33,.61) if not j else (begin+.59+.16*(j-1),.55)
            top,h=(0,21) if not j else (21+15*(j-1),15)
            center=199+top+h/2
            text=phase(part,name+'_text',x,center,200,h,a,d,6)
            for target in (text,review[-1][part]):
                target.update(uv=[0,3*top],uv_size=[600,3*h])
            ticks=span(a,a+d,5)+changes
            def zoom(t):
                return 1+(.10646 if j else .09945)*hero(t)
            def line_y(t):
                base=203 if j==0 else 225+(j-1)*15
                rise=1-ramp(a,a+d,t) if j else 1-settle((t-begin)/.86)
                return base-180+33*hero(t)+rise*5+(center-base)*zoom(t)
            text.update(offset=curve(part,'offset',ticks,lambda t:xy(xpos(t),line_y(t))),
                        size=curve(part,'size',changes or [begin],lambda t:xy(200*zoom(t),h*zoom(t))))
    hint=phase('hint','hint',320,278,512,18,11.59,1.27)
    hint['offset']=motion('hint','offset',11.59,1.27,(0,102),(0,98))
    phase('jewel','jewel',320,345,192,22,13.34,1.66)
    row=actions(0,percent(289,360),'100%', '17%', 'notice_choice')
    row.update(layer=8)
    # The moving pair hands off to the native controls at 14.69.
    # Until then their hit boxes are off-screen. Review is always interactive.
    keys=transient('keys','keys',320,315,366,62,8)
    pose('keys',keys,atlas['keys']['rest'])
    keys['offset']=curve('keys','offset',span(13.13,14.43),lambda t:xy(0,135+13*(1-settle((t-13.13)/1.3))))
    keys['alpha']=track('keys','alpha',[(13.13,0,0),(1.45,0,1),(.10,1,1),(.01,1,0)])
    entry={**row,'propagate_alpha':True,'alpha':reveal('choices',14.68,.01),
           'offset':motion('choices','offset',14.67,.01,(0,415),(0,289))}
    soft=transient('lit','lit',409.5,310,266,120,7)
    soft['alpha']=entry['alpha']
    glint=transient('gleam','gleam',409.5,310,174,38,11)
    pose('gleam',glint,22)
    glint['offset']=track('gleam','offset',[(14.69,xy(14,130),xy(14,130)),
        (1,xy(14,130),xy(160,130)),(4.866667,xy(160,130),xy(14,130))],'linear',repeat=1)
    glint['alpha']=track('gleam','alpha',[(14.69,0,0),(.11,0,1),(.78,1,1),(.11,1,0),(4.866667,0,0)],repeat=1)
    animated.append(ctrl('choices',entry))
    review.append(ctrl('choices',row))

    def group(children,again):
        test="((#form_text - 'Revisa tus ajustes.') = #form_text)"
        if again:test='(not '+test+')'
        return dict(type='panel',size=['100%','100%'],visible=False,
                    bindings=[{'binding_name':'#form_text'},view(test)],controls=children)
    # Clamp the outer width to the screen before deriving the height of the
    # inner plane. Neither size depends on a child or a sibling.
    stage=dict(type='panel',size=['100%','56.25%x'],controls=[
        ctrl('first',group(animated,False)),ctrl('review',group(review,True))])
    fit=dict(type='panel',size=['177.77778%y','100%'],max_size=['100%','100%'],
             layer=4,controls=[ctrl('stage',stage)])
    data['notice']=dict(type='panel',size=['100%','100%'],layer=8,
                        controls=[*background,ctrl('fit',fit)])
    choices=[]
    for i,(name,caption,x,skin) in enumerate([('start','Empezar',319,'go'),('settings','Ajustar primero',140,'set')]):
        # The two one-pixel factory rows share an origin. Width drives height
        # in only one direction. Keep the original button mappings and sound.
        hit=button(0,0,181,46,6+i)
        hit['size']=['100%','100%']
        hit['controls']=[ctrl(state,bitmap(skin+'_'+state,['100%','100%'],[0,0],1))
                         for state in ('rest','over','down')]
        hit['tts_name']=caption
        choices.append(ctrl(name,dict(type='panel',anchor_from='top_left',anchor_to='top_left',
            size=[percent(181,640),'25.41436%x'],offset=[percent(x,640),-i],visible=False,
            bindings=[bind('#form_button_text'),view("(#form_button_text = '"+caption+"')")],
            controls=[ctrl('press',hit)])))
    data['notice_choice']={**ui['box'](0,0,'100%',1),'controls':choices}
