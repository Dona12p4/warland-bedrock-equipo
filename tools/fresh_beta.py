"""Plan a fresh beta session on an existing map; never regenerate terrain.

Only used after an explicit request to clear ALL prior player progress.
The caller must back up, guard closed destinations and verify the exact delta.
"""
import collections,copy,json,struct
from past_terrain import NBT,root
from remove_end_portals import plan as portal_plan

FLAG='warland:beta_fresh_start_v1'
CURRENCY={'warland:warcoin','warland:warcoins_fisicos','warland:cajero_control'}
def empty_item(item):
    result={'Count':(1,0),'Damage':(2,0),'Name':(8,''),'WasPickedUp':(1,0)}
    if 'Slot' in item:result['Slot']=item['Slot']
    return result

def clear_currency(value):
    removed=0
    for key,(kind,payload) in list(value.items()):
        if kind==10:
            if payload.get('Name',(0,''))[1] in CURRENCY:
                removed+=int(payload.get('Count',(0,0))[1]);value[key]=(10,empty_item(payload))
            else:removed+=clear_currency(payload)
        elif kind==9 and payload[0]==10:
            for i,item in enumerate(payload[1]):
                if item.get('Name',(0,''))[1] in CURRENCY:
                    removed+=int(item.get('Count',(0,0))[1]);payload[1][i]=empty_item(item)
                else:removed+=clear_currency(item)
    return removed

def plan(records,namespace):
    delta,portals=portal_plan(records)
    deleted={k for k in records if k.startswith(b'player_') or k in (b'~local_player',b'scoreboard')}
    name,global_data=NBT(records[b'DynamicProperties']).root()
    props=global_data[namespace][1]
    if props.get(FLAG,(0,0))[1]:raise ValueError('Fresh beta reset was already applied; do not erase new progress')
    clear_prefixes=('warland:p_','warland:t_','warland3:account_','warland3:transaction_','warland:cash_')
    removed_props=[]
    for key in list(props):
        if (key.startswith(clear_prefixes) and key!='warland:cash_lobby_atm') or key=='warland:activated_at':
            removed_props.append(key);del props[key]
    season=json.dumps({'schema':1,'startedAt':None,'firstMandateAt':None},separators=(',',':'))
    props.update({FLAG:(1,1),'warland:beta':(1,1),'warland:beta_feedback_v1':(1,1),
        'warland:beta_free_shop':(1,0),'warland:insurance_preview':(1,0),
        'warland:next_id':(6,0.),'warland:heart_overlay_v1':(1,0),
        'warland3:season':(8,season),'warland:beta_season':(8,season)})
    delta[b'DynamicProperties']=root(name,global_data)
    currency=0;actor_sessions=0;drop_ids=set()
    for key,original in records.items():
        is_actor=key.startswith(b'actorprefix')
        is_block_entity=len(key) in (9,13) and key[8 if len(key)==9 else 12]==49
        if not (is_actor or is_block_entity):continue
        data=delta.get(key,original);reader=NBT(data);parts=[];changed=False
        while reader.i<len(data):
            start=reader.i;name,value=reader.root()
            if is_actor and value.get('identifier',(0,''))[1]=='minecraft:item' and value.get('Item',(10,{}))[1].get('Name',(0,''))[1] in CURRENCY:
                deleted.add(key);drop_ids.add(key[len(b'actorprefix'):]);currency+=int(value['Item'][1].get('Count',(0,0))[1]);break
            count=clear_currency(value);currency+=count;edited=bool(count)
            if is_actor:
                for _,entry in value.get('DynamicProperties',(10,{}))[1].items():
                    for prop in ('warland:cash_session','warland:cash_owner'):
                        if prop in entry[1]:del entry[1][prop];actor_sessions+=1;edited=True
            parts.append(root(name,value) if edited else data[start:reader.i]);changed|=edited
        if changed and key not in deleted:delta[key]=b''.join(parts)
    if drop_ids:
        for key,value in records.items():
            if not key.startswith(b'digp'):continue
            if len(value)%8:raise ValueError('Unexpected actor index length')
            filtered=b''.join(value[i:i+8] for i in range(0,len(value),8) if value[i:i+8] not in drop_ids)
            if filtered!=value:delta[key]=filtered
    for key in deleted:delta.pop(key,None)
    report={'portalCleanup':portals,'removedPlayerRecords':sum(k.startswith(b'player_') or k==b'~local_player' for k in deleted),
        'removedAccounts':sum(k.startswith('warland3:account_') for k in removed_props),
        'removedTeams':sum(k.startswith('warland:t_') for k in removed_props),
        'removedProgressProperties':len(removed_props),'removedPhysicalTestCurrency':currency,
        'clearedBankSessions':actor_sessions,'changedRecords':len(delta),'deletedRecords':len(deleted),
        'seasonStarted':False,'firstEntryForEveryone':True,'terrainRegenerated':False}
    return delta,deleted,report

def reset_level(data):
    name,value=NBT(data[8:]).root();previous=copy.deepcopy(value)
    for key,new in {'Time':0,'GameType':0,'SpawnX':1240,'SpawnY':72,'SpawnZ':-1368,
                    'LevelName':'WARLAND 3 BETA','rainLevel':0.,'lightningLevel':0.}.items():
        if key in value:value[key]=(value[key][0],new)
    # Retain currentTick: map mechanisms may have persistent tick deadlines.
    raw=root(name,value)
    return data[:4]+struct.pack('<I',len(raw))+raw,{k for k in value if value[k]!=previous[k]}
