// Проверка правил боя без картинки: node tests/rules.js
const S=require('../site/sim.js'),P=require('../site/profile.js');const {CFG,idx}=S;let bad=0;const ok=(n,v,x='')=>{console.log((v?'ok   ':'FAIL ')+n,x);if(!v)bad++};
const at=id=>CFG.levels.findIndex(l=>l.id===id);const mk=(l='boss')=>{const g=S.create({seed:3,level:at(l)});g.queue=[{t:999,kind:'spore',row:0}];g.next=0;g.salt=900;return g};
const put=(g,k,r,c,lv=1,age=99,x={})=>{g.jars[idx(r,c)]={id:g.id++,kind:k,lv,rot:0,age,hp:CFG.jars[k].tiers[lv-1].hp,cd:0,hurt:0,ice:0,...x};return g.jars[idx(r,c)]};
const run=(g,s)=>{const e=[];for(let i=0;i<s/S.STEP;i++){S.step(g);e.push(...g.events);g.events.length=0}return e};const foe=(g,k,r,x,m)=>{S.spawn(g,k,r,x,m);return g.foes.at(-1)};
{const g=mk();put(g,'cuke',2,1,3);const f=foe(g,'bee',2,6);run(g,2);ok('кружочки не достают муху',f.hp===CFG.foes.bee.hp);put(g,'dill',2,0,1);run(g,4);ok('укроп сбивает муху',f.hp<=0)}
{const g=mk();put(g,'horse',2,4,1);const f=foe(g,'bee',2,5.2);run(g,1);ok('хрен муху не достаёт',f.hp===CFG.foes.bee.hp)}
{const g=mk();put(g,'cuke',2,1,3);const f=foe(g,'spiky',2,6);const e=run(g,3);ok('кружочки отскакивают от ежа',f.hp===CFG.foes.spiky.hp&&e.some(q=>q.type==='clang'));g.logs=1;S.stoke(g);const h=f.hp;run(g,2);ok('в жару печи берут',f.hp<h-CFG.stove.burn*2-20,`${h} → ${f.hp.toFixed(0)}`)}
{const g=mk();put(g,'cuke',2,1,1);put(g,'honey',2,3,3);const f=foe(g,'spiky',2,6.5),q=foe(g,'ghost',1,6.5);put(g,'cuke',1,1,1);run(g,3);ok('горящий кружок берёт ежа',f.hp<CFG.foes.spiky.hp);ok('без сбитня в ряду сквозняк цел',q.hp===CFG.foes.ghost.hp);put(g,'honey',1,3,3);run(g,4);ok('горящий кружок берёт сквозняка',q.hp<CFG.foes.ghost.hp,q.hp.toFixed(0))}
{const g=mk();put(g,'horse',2,4,1);const f=foe(g,'spiky',2,5.4);run(g,2);ok('хрен колет ежа',f.hp<CFG.foes.spiky.hp-50,f.hp.toFixed(0))}
{const g=mk();const j=put(g,'cuke',2,2,1),f=foe(g,'frost',2,5);f.hp=200;const e=run(g,5);ok('мерзляк разбежался и снёс огурец',e.some(q=>q.type==='rush')&&e.some(q=>q.type==='bump'&&q.how==='smash')&&g.jars[idx(2,2)]!==j)}
{const g=mk();const j=put(g,'cab',2,3,1),f=foe(g,'frost',2,6);f.hp=200;let e=[];while(!e.length&&g.t<9)e=run(g,.1).filter(q=>q.type==='bump');ok('капуста удержала удар',e[0]?.how==='cab'&&f.dizzy>2.5&&j.hp<=600-CFG.rush.hit+1&&j.hp>300,`${j.hp.toFixed(0)}`);const x=f.x;run(g,2);ok('оглушён и стоит',f.x===x&&j.hp>=400)}
{const g=mk();put(g,'cuke',2,4,1);S.open(g,2,4);const f=foe(g,'frost',2,7);f.hp=200;let e=[];while(!e.length&&g.t<9)e=run(g,.1).filter(q=>q.type==='bump');ok('на рассоле поскользнулся',e[0]?.how==='slip'&&f.fell)}
{const g=mk();put(g,'cuke',2,3,1);const f=foe(g,'spore',2,4),q=foe(g,'spore',4,4);const x=f.x;ok('закатал',S.raise(g,2,3)==='');ok('хлопок отбросил соседа',Math.abs(f.x-x-CFG.clap)<1e-9&&q.x===4,f.x.toFixed(1))}
{const g=mk();const j=put(g,'cuke',2,3,1,CFG.ripen[0]);const r=[S.refund(g,j)];j.age+=99;r.push(S.refund(g,j));j.lv=2;j.age=CFG.ripen[1];r.push(S.refund(g,j));j.age+=99;r.push(S.refund(g,j));j.lv=3;j.age=CFG.ripen[2];r.push(S.refund(g,j));j.age+=99;r.push(S.refund(g,j));ok('соль: молодая в убыток, прокачанная с прибылью',r[1]<50&&r[2]<85&&r[3]>85&&r[4]>=160&&r[5]>200,r.join(' '))}
{const n=wet=>{const g=mk();if(wet){put(g,'cuke',2,5,1);S.open(g,2,5)}const f=foe(g,'puff',2,5.5);run(g,.1);f.hp=0;const e=run(g,.1);return [g.foes.length,e.some(q=>q.type==='split')]};ok('споровик лопается на двух',n(false).join()==='2,true');ok('в рассоле не лопается',n(true).join()==='0,false')}
{const g=mk();const f=foe(g,'spiky',1,6),b=foe(g,'bee',3,7);ok('подсказка просит хрен и укроп',S.needs(g).map(q=>q.kind+q.row).join()==='horse1,dill3');put(g,'horse',1,4);put(g,'dill',2,0);ok('нужное стоит, подсказки нет',S.needs(g).length===0);const k=mk('stove');foe(k,'spiky',1,6);ok('чего нет на сцене, того не просит',S.needs(k).length===0)}
{const g=mk();put(g,'cuke',2,1,3);const a=foe(g,'spore',2,5),b=foe(g,'spore',2,5.5);run(g,1);ok('корона пробивает насквозь',a.hp<110&&b.hp<110,`${a.hp.toFixed(0)} ${b.hp.toFixed(0)}`);const h=mk();put(h,'cuke',2,1,2);const c=foe(h,'spore',2,5),d=foe(h,'spore',2,5.5);run(h,1);ok('шарф ещё нет',c.hp<110&&d.hp===110)}
{const g=mk(),f=foe(g,'magpie',0,9,{high:1});put(g,'cuke',2,2,3);run(g,4);const s=g.jars[idx(2,2)];ok('сорока села',f.high===0&&!f.away,`${f.row},${f.x}`);s.age=99;s.lv=2;S.raise(g,2,2);ok('хлопок спугнул сороку',f.away===true)}
{const g=mk();g.storm=5;const j=put(g,'cuke',1,7);run(g,.2);ok('метель морозит правую половину',j.ice>0);g.logs=2;S.stoke(g);ok('полено растопило',j.ice===0&&g.storm===0&&g.heat===CFG.stove.len)}
{const a=S.create({seed:5,level:at('den')}),b=S.create({seed:5,level:at('den')});for(let i=0;i<4000;i++){S.step(a);S.step(b);a.events.length=b.events.length=0}ok('одинаковый сид, одинаковый бой',JSON.stringify(a)===JSON.stringify(b));ok('состояние сохраняется в JSON',JSON.stringify(JSON.parse(JSON.stringify(a)))===JSON.stringify(a))}
// Темнота и фонарь
{const g=mk('dark');put(g,'cuke',4,1,3);const f=foe(g,'spore',4,5.5);run(g,1.2);ok('в темноте не стреляют',f.hp===CFG.foes.spore.hp,f.hp);ok('фонарь вешается',S.carry(g,4,5)==='');const e=run(g,3);ok('под фонарём стреляют',f.hp<CFG.foes.spore.hp||f.hp<=0,f.hp.toFixed(0))}
{const walk=lamp=>{const g=mk('dark');S.carry(g,lamp?2:0,lamp?5:0);run(g,2);const f=foe(g,'spore',2,5.6);const x=f.x;run(g,1);return x-f.x};const a=walk(true),b=walk(false);ok('под фонарём идут медленнее',a<b*.7,`${a.toFixed(2)} против ${b.toFixed(2)}`)}
{const g=mk('dark');put(g,'horse',4,4,1);const f=foe(g,'spore',4,5.2);run(g,1.5);ok('хрен бьёт на ощупь',f.hp<CFG.foes.spore.hp)}
{const g=mk('den');S.carry(g,0,8);g.logs=1;put(g,'cuke',4,1,3);const f=foe(g,'spore',4,5.5);S.stoke(g);run(g,1.6);ok('полено освещает весь погреб',f.hp<CFG.foes.spore.hp)}
{const g=mk('den');S.carry(g,2,5);run(g,2);const f=foe(g,'ghost',2,5.6);const e=run(g,2);ok('сквозняк задул фонарь',e.some(q=>q.type==='blown')&&g.lamp.out>0);S.carry(g,1,3);const q=run(g,1.6);ok('перевесил, и он загорелся',g.lamp.out===0&&q.some(w=>w.type==='relit'))}
// Крот и норы
{const g=mk('mole');put(g,'cuke',2,1,3);const f=foe(g,'mole',2,8,{under:true,exit:4});const e=run(g,3);ok('крота под землёй не достать',f.under&&f.hp===CFG.foes.mole.hp);let n=0;while(!e.some(q=>q.type==='dig')&&n++<400)e.push(...run(g,.1));ok('крот вырыл нору',g.holes.filter(Boolean).length===1&&!f.under,`${n/10} с, x ${f.x.toFixed(1)}`);const i=g.holes.findIndex(Boolean),r=S.rowOf(i),c=S.colOf(i);g.foes.length=0;const w=run(g,CFG.dig.every+.5);ok('из норы лезет плесень',w.some(q=>q.type==='crawl')&&g.foes.length===1);g.foes.length=0;ok('нору затыкают банкой',S.place(g,'cuke',r,c)===''&&!g.holes[i]);const z=run(g,CFG.dig.every*2);ok('из заткнутой не лезет',!z.some(q=>q.type==='crawl')&&g.stats.plugged===1)}
{const g=mk('mole');put(g,'cuke',2,5,1);const f=foe(g,'mole',2,6,{under:true,exit:3});run(g,.1);f.x=5.5;S.open(g,2,5);const e=run(g,.3);ok('рассол выгоняет крота',!f.under&&f.dizzy>2&&e.some(q=>q.type==='flood')&&!g.holes.some(Boolean),`${f.dizzy}`)}
{const g=mk('mole');g.holes[idx(1,4)]={t:5,left:3};put(g,'cuke',1,5,1);S.open(g,1,5);const e=run(g,.2);ok('рассол заливает нору',!g.holes[idx(1,4)]&&g.stats.plugged===1)}
{const g=mk('mole');g.queue=[];g.holes[idx(1,4)]={t:5,left:1};run(g,1);ok('пока есть нора, победы нет',g.status==='play',g.status);g.holes[idx(1,4)]=null;run(g,1);ok('нет нор, победа',g.status==='won',g.status)}
// Кот
{const g=mk('cat');ok('кот сначала спит',S.canCat(g)==='nap'&&S.cat(g,1)==='nap');const n=g.cat.nap;run(g,2);const a=n-g.cat.nap;S.stoke(g);const m=g.cat.nap;run(g,2);const b=m-g.cat.nap;ok('у горячей печи высыпается втрое быстрее',Math.abs(b/a-3)<.05,`${a.toFixed(2)} и ${b.toFixed(2)}`);g.heat=0;g.cat.nap=.2;const e=run(g,.5);ok('проснулся',e.some(q=>q.type==='wake')&&S.canCat(g)==='')}
{const g=mk('cat');g.cat.nap=0;const a=foe(g,'spore',2,4),b=foe(g,'spore',2,6),c=foe(g,'spore',3,4),x=a.x;ok('кот побежал',S.cat(g,2)===''&&S.canCat(g)==='busy');const e=run(g,2);ok('сбил всех в ряду, соседний ряд цел',a.hp<=CFG.foes.spore.hp-CFG.cat.hit&&b.hp<=CFG.foes.spore.hp-CFG.cat.hit&&c.hp===CFG.foes.spore.hp,`${a.hp} ${b.hp} ${c.hp}`);ok('отбросил и оглушил',a.x>x+.5,a.x.toFixed(2));ok('вернулся на печь',!g.cat.on&&S.canCat(g)==='nap'&&e.some(q=>q.type==='home')&&g.stats.paw===2)}
{const g=mk('mole');g.cat.nap=0;const f=foe(g,'mole',2,7,{under:true,exit:2});S.cat(g,2);const e=run(g,2);ok('кот ловит крота под землёй',f.hp<=0&&g.stats.caught===1&&!g.holes.some(Boolean)&&e.some(q=>q.type==='paw'&&q.how==='catch'))}
{const g=mk();g.cat.nap=0;const f=foe(g,'spiky',2,4),q=foe(g,'spore',2,7);S.cat(g,2);const e=run(g,2);ok('об ежа укололся и дальше не побежал',f.hp===CFG.foes.spiky.hp&&q.hp===CFG.foes.spore.hp&&!g.cat.on&&e.some(w=>w.how==='ouch'))}
{const g=mk();g.cat.nap=0;const f=foe(g,'ghost',2,4),y=foe(g,'yeti',3,7);S.cat(g,2);run(g,2);ok('сквозняка кот не замечает',f.hp===CFG.foes.ghost.hp);const h=y.hp;g.cat.nap=0;S.cat(g,3);run(g,1.5);ok('йети замирает, но цел',y.hp===h&&y.dizzy>0,`${y.dizzy.toFixed(1)}`)}
{const g=mk('thief');g.cat.nap=0;const f=foe(g,'magpie',1,6);f.high=0;f.loot={kind:'lid'};S.cat(g,1);run(g,2);ok('кот ловит сороку на земле',f.hp<=0&&g.stats.caught===1)}
{const g=mk('dark');ok('в сцене без кота его нет',S.canCat(g)==='no'&&S.cat(g,1)==='no')}
// Кладовая
{const K=(l,...kit)=>{const g=S.create({seed:3,level:at(l),kit});g.queue=[{t:999,kind:'spore',row:0}];g.next=0;return g};const base=K('storm');
ok('берут не больше двух вещей и только полезные',K('storm','sack','garlic','press').kit.join()==='sack,garlic'&&K('first','cream','wick','boots','press').kit.join()==='press');
ok('мешок соли',K('storm','sack').salt===base.salt+CFG.shelf.things.sack.salt);
{const g=K('storm','logs');const n=g.logs;S.stoke(g);ok('сухие дрова: полено лишнее и горит дольше',n===base.logs+1&&g.heat===CFG.stove.len+4)}
ok('сметана: кот проснётся вдвое раньше',K('storm','cream').cat.nap===base.cat.nap/2);
{const f=kit=>{const g=K('storm',...kit);g.salt=900;put(g,'cuke',2,3,1);S.open(g,2,3);return g.pools[0].len};ok('черпак: лужа вдвое дольше',f(['ladle'])===f([])*2)}
{const f=kit=>{const g=K('storm',...kit);g.storm=5;const a=put(g,'cuke',1,6),b=put(g,'cuke',1,7);run(g,.2);return[a.ice>0,b.ice>0].join()};ok('валенки: метель морозит только с восьмого места',f([])==='true,true'&&f(['boots'])==='false,true',f([])+' '+f(['boots']))}
{const f=kit=>{const g=K('storm',...kit);g.salt=900;const j=put(g,'cuke',2,3,1);S.raise(g,2,3);const p=900-g.salt;j.age=99;return[p,S.refund(g,j)]};const[a,b]=f([]),[c,d]=f(['press']);ok('машинка: закатка дешевле, и возврат тоже',c===Math.round(a*.8)&&d<b,`${a} ${c}, назад ${b} ${d}`)}
{const f=kit=>{const g=K('storm',...kit);const a=foe(g,'spore',2,CFG.gate+.4),b=foe(g,'spore',2,5),c=foe(g,'spore',3,5),n=g.barrel;run(g,3);return[a.hp<=0,b.hp<=0,c.hp>0,g.barrel===n,g.broom]};const a=f(['broom']),b=f([]);ok('метла выметает весь ряд и бочки целы',a.join()==='true,true,true,true,0'&&b[1]===false&&b[3]===false,a.join()+' / '+b.join())}
{const walk=kit=>{const g=K('storm',...kit);const j=put(g,'cuke',2,3,1);g.mold[idx(2,4)]={age:0};run(g,6);return j.rot};const a=walk([]),b=walk(['garlic']);ok('чеснок: банка портится вдвое медленнее',a>0&&Math.abs(a/b-2)<.1,`${a.toFixed(3)} и ${b.toFixed(3)}`)}
{const g=K('den','wick');const far=(g,r,x)=>{S.carry(g,2,5);run(g,1);g.foes.length=0;const f=foe(g,'spore',r,x);return S.seen(g,f)};ok('новый фитиль: светит шире, но не выше',far(g,2,7.8)&&!far(K('den'),2,7.8)&&!far(g,4,5.5))}}
// Очки и серия засола
{const g=mk();foe(g,'spore',2,5).hp=1;foe(g,'frost',1,5).hp=1;for(const f of g.foes)f.hp=0;run(g,.1);ok('очки: за врага даётся его цена',g.score===CFG.foes.spore.pts+CFG.foes.frost.pts&&S.times(g)===1,g.score)}
{const g=mk();const at=[];g.pools.push({id:1,r:2,c:5,n:1,kind:'cuke',t:30,len:30});for(let i=0;i<6;i++){const f=foe(g,'spore',2,5.5);run(g,.1);f.hp=0;const was=g.score;run(g,.1);at.push(g.score-was)}ok('засол: второй дороже первого, дальше множитель упирается в потолок',at.join()==='20,30,40,50,50,50'&&g.stats.series===6,at.join());
run(g,CFG.points.gap+.1);ok('серия засола остывает',S.times(g)===1&&g.hot===0);const f=foe(g,'spore',2,5.5);run(g,.1);f.hp=0;const was=g.score;run(g,.1);ok('после паузы серия начинается заново',g.score-was===20&&g.series===1&&g.stats.series===6)}
{const g=mk();const f=foe(g,'spore',2,CFG.gate+.02);run(g,.5);ok('за врага, который добрался до бочек, очков нет',g.barrel===4&&g.score===0)}
{const g=mk('open');g.score=500;g.barrel=4;g.stats.salted=3;const a=S.points(g);g.status='won';const b=S.points(g);g.status='lost';const c=S.points(g);ok('после победы очки за бочки и задание, после проигрыша нет',a.sum===500&&b.kegs===400&&b.task===300&&b.sum===1200&&c.sum===500,`${a.sum} ${b.sum} ${c.sum}`)}
{const g=S.create({seed:3,level:at('long')});g.night=6;g.score=1000;g.status='lost';ok('в долгой зиме очки за пережитые ночи',S.points(g).sum===1000+5*CFG.points.night)}
// Профиль
{const won=(l,score)=>{const g=S.create({seed:1,level:at(l)});Object.assign(g,{score,status:'won',t:100});Object.assign(g.stats,{killed:9,salted:4,raised:3,opened:2,series:3});return g};const p=P.clean(null,CFG),a=P.add(p,won('cab',900),S);
ok('победа: очки, рекорд, крышки и счётчики',p.points===1400&&p.best.cab===1400&&p.lids.cab===3&&p.sum.fights===1&&p.sum.wins===1&&p.sum.killed===9&&p.sum.series===3&&a.top&&a.had===0);
const b=P.add(p,won('cab',100),S);ok('слабый дубль рекорд не портит, но очки копятся',p.best.cab===1400&&p.points===2000&&!b.top&&b.had===1400);
const g=won('cab',5000);g.status='lost';g.barrel=0;const c=P.add(p,g,S);ok('проигрыш даёт очки, но не рекорд и не крышки',p.points===7000&&p.best.cab===1400&&p.lids.cab===3&&p.sum.wins===2&&!c.top&&c.now.i>c.was.i);
p.name='Ёж <b>"\u2603';p.face='cab';const q=P.unpack(P.pack(p),CFG);ok('код переноса возвращает тот же профиль',JSON.stringify(q)===JSON.stringify(p));ok('повторная загрузка кода ничего не меняет',JSON.stringify(P.merge(p,q))===JSON.stringify(p));
{const all=Object.fromEntries(Object.keys(CFG.home).map(k=>[k,CFG.home[k].price.length])),A=S.create({level:3}),B=S.create({level:3,home:all}),J=(g,lv=1)=>{g.jars[idx(2,3)]={id:9,kind:'cab',lv,age:0,rot:0,hp:1,cd:1,hurt:0,ice:0};return g.jars[idx(2,3)]};
ok('ремонт: соль, здоровье и жар растут',B.salt===A.salt+60&&S.full(B,J(B))>S.full(A,J(A))*1.2&&S.heatLen(B)>S.heatLen(A)&&B.hoop===1&&!A.hoop);ok('ремонт: лишние ступени и чужие слова не проходят',JSON.stringify(S.create({level:0,home:{salt:99,xxx:5,edge:-3}}).home)==='{"salt":3}');ok('ремонт не действует в вызове дня',!Object.keys(S.create(S.daily('2026-12-29')).home).length);
for(const [g,n] of [[A,4],[B,5]]){g.queue=[{t:9999,kind:'spore',row:0}];g.next=0;g.jars.fill(null);S.spawn(g,'spore',2,-0.9);for(let i=0;i<300;i++)S.step(g);ok(n===5?'обруч спасает бочку один раз':'без обруча бочка бьётся',g.barrel===n&&!(g.hoop>0));}
const p=P.clean({v:3,points:3000},CFG);ok('ремонт куплен: очки ушли, звание осталось',P.build(p,'salt',CFG)&&P.purse(p,CFG)===2400&&p.points===3000&&P.build(p,'salt',CFG)&&P.purse(p,CFG)===200&&!P.build(p,'salt',CFG)&&p.home.salt===2);const q=structuredClone(p);P.unbuild(q);ok('ремонт разобран: всё вернулось, старая копия не мешает',P.purse(q,CFG)===3000&&!P.merge(p,q).home.salt&&!P.merge(q,p).home.salt);ok('ремонт едет в коде профиля',P.unpack(P.pack(p),CFG).home.salt===2);}
{const A=P.clean({v:3,points:9000,lids:{first:7}},CFG),B=P.clean({v:3,era:1,points:10},CFG);ok('начал с нуля: старая копия не воскресает',P.merge(A,B).points===10&&P.merge(B,A).points===10&&!P.merge(A,B).lids.first&&P.unpack(P.pack(B),CFG).era===1);}const o=P.clean({v:3,points:100,lids:{first:5,cab:4},best:{first:800},sum:{fights:2,nights:7},name:'Другой'},CFG),m=P.merge(p,o);ok('слияние берёт лучшее из двух',m.points===7000&&m.lids.cab===7&&m.lids.first===5&&m.best.first===800&&m.best.cab===1400&&m.sum.nights===7&&m.sum.fights===3&&m.name==='Другой'&&m.face==='cab')}
{const bad=P.clean({points:'1e99',name:'<img src=x onerror=1>\u202e\n'.repeat(5),face:'yeti',lids:{first:255,__proto__:1,nope:7},best:{cab:-5,first:'12.7'},kit:['sack','sack','<b>',7,'constructor'],sum:{killed:NaN,time:Infinity,x:9}},CFG);
ok('кривой профиль чинится',bad.points===1e9&&bad.name.length<=P.NAME&&!/[\n\u202e]/.test(bad.name)&&bad.lids.first===15&&!('nope' in bad.lids)&&!('cab' in bad.best)&&bad.best.first===12&&bad.kit.join()==='sack'&&bad.sum.killed===0&&!('x' in bad.sum),JSON.stringify(bad).slice(0,160));
ok('чужой текст не код профиля',['','привет','RASSOL1.','RASSOL1.@@','RASSOL1.W10=','RASSOL1.bnVsbA=='].every(t=>P.unpack(t,CFG)===null));
ok('закрытый портрет не поставить',P.clean({points:100,face:'yeti'},CFG).face==='cuke'&&P.clean({points:60000,face:'yeti'},CFG).face==='yeti');
const all=P.RANKS.flatMap(r=>r.faces);ok('звания растут, портреты не повторяются',P.RANKS.every((r,i)=>!i||r.at>P.RANKS[i-1].at)&&new Set(all).size===all.length&&P.rank(0).i===0&&P.rank(1e9).part===1&&P.rank(700).i===1&&P.rank(699).left===1)}
{const old={v:3,lids:{first:7,open:1},kit:['sack'],nights:4},p=P.clean(old,CFG);ok('сохранение прошлой версии подхватывается',p.lids.first===7&&p.lids.open===1&&p.kit.join()==='sack'&&p.sum.nights===4&&p.points===0)}
// Снеговик: тает только от рассола и огня
{const g=mk('snow');const f=foe(g,'snowman',2,6);put(g,'cuke',2,2,3);put(g,'horse',2,4,3);const e=run(g,4);ok('снеговик: кружочки и хрен вязнут в снегу',f.hp===CFG.foes.snowman.hp&&e.some(q=>q.type==='poof')&&!e.some(q=>q.type==='hit'),f.hp)}
{const g=mk('snow');const f=foe(g,'snowman',2,4.5);put(g,'horse',2,3,1);S.open(g,2,3);const a=f.hp;ok('снеговик: вскрытие бьёт втрое',a===CFG.foes.snowman.hp-160*.5*3,a);const x=f.x;run(g,1);ok('снеговик: в луже тает',Math.abs(a-f.hp-CFG.snow.pool-14*2)<4||f.hp<=0,a-f.hp);run(g,2);ok('снеговик растаял и засолен',f.hp<=0&&g.stats.melted===1&&g.stats.salted===1&&g.score===70,g.score)}
{const g=mk('snow');const f=foe(g,'snowman',2,6);g.heat=3;run(g,1);ok('снеговик: у жаркой печи тает вдвое быстрее ледяных',Math.abs(CFG.foes.snowman.hp-f.hp-36)<2,f.hp)}
{const g=mk('storm');const f=foe(g,'snowman',2,8);put(g,'cuke',2,1,1);put(g,'honey',2,4,3);const e=run(g,3);ok('снеговик: горящие кружочки его берут',f.hp<CFG.foes.snowman.hp&&e.some(q=>q.type==='hit'&&q.fire),f.hp)}
{const g=mk('snow');const f=foe(g,'snowman',2,4.9);const j=put(g,'cab',2,4,3);run(g,1.2);const half=j.hp/2600;const e=run(g,1.6);ok('снеговик давит даже капусту в короне за две с половиной секунды',half>.4&&half<.6&&!g.jars[idx(2,4)]&&g.stats.crushed===1&&g.stats.eaten===0&&!g.mold[idx(2,4)]&&e.some(q=>q.type==='crushed'),half.toFixed(2));ok('раздавил, и третьей крышки нет',!S.doneTask(g))}
{const g=mk('snow');g.cat.nap=0;const f=foe(g,'snowman',2,4);S.cat(g,2);run(g,1);ok('кот снеговика только отбрасывает',f.hp===CFG.foes.snowman.hp&&f.x>5&&f.dizzy>0,f.x.toFixed(1))}
{const g=S.create({seed:3,level:at('snow'),kit:['broom']});g.queue=[{t:999,kind:'spore',row:0}];g.next=0;const f=foe(g,'snowman',2,CFG.gate+.1);run(g,2);ok('метла выметает и снеговика',f.hp<=0&&g.barrel===5&&g.broom===0)}
{const g=mk('snow');foe(g,'snowman',2,5.4);const a=put(g,'cuke',2,4,1),b=put(g,'cuke',1,4,1);put(g,'cuke',2,2,2);put(g,'cuke',4,5,2);put(g,'cuke',4,4,3);b.age=0;ok('подсказка: какая банка достанет снеговика',S.melts(g,2,4)&&!S.melts(g,1,4)&&!S.melts(g,2,2)&&!S.melts(g,4,5)&&S.melts(g,4,4)&&!S.melts(g,0,0))}
// Столбец у самых бочек
{const all=[];for(let r=0;r<S.ROWS;r++)for(let c=S.LEFT;c<S.COLS;c++)all.push([r,c]);ok('номера клеток не путаются',all.length===50&&new Set(all.map(q=>idx(...q))).size===50&&all.every(([r,c])=>S.rowOf(idx(r,c))===r&&S.colOf(idx(r,c))===c&&idx(r,c)>=0&&idx(r,c)<50))}
{const g=mk();g.salt=999;const w=[0,1,2,3,4].map(r=>S.place(g,'cuke',r,-1));ok('банку ставят у самых бочек в любом ряду',w.join('')===''&&g.jars.filter(Boolean).length===5,w.join());ok('а за бочками уже нельзя',S.place(g,'cuke',2,-2)!==''&&S.place(g,'cuke',2,9)!=='');g.queue=[{t:999,kind:'spore',row:0}];const f=foe(g,'spore',2,6);run(g,3);ok('оттуда огурец стреляет по всему ряду',f.hp<CFG.foes.spore.hp,f.hp)}
{const g=mk();put(g,'cab',2,-1,1);const f=foe(g,'spore',2,.6);const e=run(g,6);ok('враг сначала грызёт банку, а не бочку',g.barrel===5&&g.jars[idx(2,-1)].hp<600&&f.x>-.2,f.x.toFixed(2))}
{const g=mk('storm');put(g,'cuke',2,-1,1);put(g,'cuke',2,6,1);g.queue=[{t:g.t,storm:true},{t:999,kind:'spore',row:0}];g.next=0;run(g,CFG.storm.warn+2);ok('метель туда не достаёт',g.storm>0&&!(g.jars[idx(2,-1)].ice>0)&&g.jars[idx(2,6)].ice>0)}
{const g=mk();const f=foe(g,'spore',2,-.5);run(g,1);ok('враг за первой клеткой ещё не у бочек',f.hp===CFG.foes.spore.hp&&g.barrel===5&&f.x<-.5,f.x.toFixed(2));run(g,3);ok('прошёл полосу и разбил бочку',g.barrel===4&&!g.kegs[2])}
{const g=mk();const f=foe(g,'spore',2,-.6),q=foe(g,'spore',1,-.6);put(g,'cuke',2,0,3);run(g,.4);ok('огурец за спину не стреляет',f.hp===CFG.foes.spore.hp);S.open(g,2,0);run(g,.1);ok('а рассол из первой клетки достаёт до самых бочек',f.hp<=0&&q.hp<=0&&g.barrel===5)}
{const g=mk();g.cat.nap=0;const f=foe(g,'spore',2,-.7);f.hp=50;S.cat(g,2);run(g,.5);ok('кот достаёт и у самых бочек',f.hp<=0&&g.barrel===5)}
// Мыши
{const g=mk('snow');const f=foe(g,'mouse',2,8);put(g,'cuke',2,1,3);const e=run(g,3);ok('мышь: кружочки летят над ней',f.hp===CFG.foes.mouse.hp&&!e.some(q=>q.type==='shoot'))}
{const g=mk('snow');const f=foe(g,'mouse',2,5);put(g,'horse',2,3,1);run(g,2);ok('мышь: хрен достаёт',f.hp<=0)}
{const g=mk('snow');const j=put(g,'cab',2,1,1);const f=foe(g,'mouse',2,1.6);g.salt=100;const e=run(g,4);ok('мышь шмыгает мимо банок, крадёт соль и не трогает бочки',j.hp===600&&g.barrel===5&&f.sack===15&&f.back&&e.some(q=>q.type==='nicked')&&g.stats.nicked===15,g.salt.toFixed(0));
const was=g.salt;f.hp=0;const e2=run(g,.1);ok('убитая по дороге мышь возвращает мешок',g.salt>=was+15&&g.stats.nicked===0&&e2.some(q=>q.type==='sack'))}
{const g=mk('snow');const f=foe(g,'mouse',2,CFG.gate+.2);g.salt=7;run(g,.6);ok('мышь берёт не больше, чем есть',f.sack>=7&&f.sack<=11&&g.salt>=0,f.sack);run(g,12);ok('мышь убежала: очков и бочек это не стоит',!g.foes.length&&g.score===0&&g.barrel===5&&g.stats.killed===0)}
{const g=mk('cat');g.cat.nap=0;for(let i=0;i<6;i++)foe(g,'mouse',2,4+i*.42);S.cat(g,2);run(g,2);ok('кот ловит всю стаю за один забег',!g.foes.length&&g.stats.paw===6&&S.doneTask(g)&&!g.mold.some(Boolean),g.stats.paw)}
{const g=mk('cat');for(let i=0;i<6;i++)foe(g,'mouse',2,3.4+i*.42);put(g,'cuke',2,4,1);S.open(g,2,4);run(g,.1);ok('одна вскрытая банка накрывает стаю, множитель дорастает до пяти',!g.foes.length&&g.stats.salted===6&&g.score===5*(2+3+4+5+5+5),g.score)}
{const g=S.create({seed:5,level:at('cat')}),lv=CFG.levels[at('cat')],q=g.queue.filter(q=>q.mice),m=g.queue.filter(q=>q.kind==='mouse');ok('стаи приходят по расписанию, каждая в своём ряду',q.length===lv.mice.length&&m.length===q.length*CFG.mice.pack&&q.every(w=>m.filter(z=>z.row===w.row&&z.t>w.t&&z.t<w.t+8).length>=6)&&!g.queue.some(w=>w.log&&(w.kind==='mouse'||w.kind==='snowman')))}
// Долгая зима
{const g=S.create({seed:3,level:at('long')});const e=[];let n=0;g.barrels&&0;while(g.night<6&&n++<4000){const w=run(g,.1);if(g.offer)S.take(g,g.offer[0]);e.push(...w);g.foes.length=0;g.holes.fill(null);for(const f of g.foes)f.hp=0}const nights=e.filter(q=>q.type==='night').map(q=>q.n+(q.dark?'т':''));ok('ночи идут одна за другой, третья тёмная',nights.join()==='1,2,3т,4,5,6т'||nights.join()==='2,3т,4,5,6т',nights.join())}
// Бабушкины хитрости
const wave=()=>{const g=S.create({seed:4,level:at('long')});let n=0;while(!g.offer&&n++<9000){S.step(g);g.foes.length=0;g.holes.fill(null)}return g};
{const g=wave();const t=g.t,s=g.salt;for(let i=0;i<60;i++)S.step(g);ok('после первой ночи три разные хитрости, и время стоит',g.night===2&&new Set(g.offer).size===3&&g.t===t&&g.salt===s,g.offer.join());
ok('чужую взять нельзя',S.take(g,'нет')==='no'&&!!g.offer);const k=g.offer[0];S.take(g,k);S.step(g);ok('взял, и бой пошёл дальше',!g.offer&&g.t>t&&S.take(g,k)==='no')}
{const g=wave();for(const [k,q] of Object.entries(CFG.tricks))if(!q.now)g.tricks[k]=q.max;g.barrel=5;g.broom=1;g.logs=3;ok('всё взято, предлагать нечего',S.draw(g)===null);g.kegs[2]=false;g.barrel=4;ok('бочку чинят только разбитую',S.draw(g).join()==='keg');g.offer=['keg'];S.take(g,'keg');ok('бочка снова цела',g.barrel===5&&g.kegs[2])}
const wit=(k,n=1)=>{const g=mk('storm');g.tricks[k]=n;return g};
{const g=mk('storm');const j=put(g,'cuke',2,1,1);j.hp=50;g.offer=['glass'];S.take(g,'glass');ok('толстое стекло укрепляет и стоящие банки, раны остаются',Math.abs(j.hp-70)<.01&&S.full(g,j)===140);S.raise(g,2,1);ok('и закатанные',j.hp===160*1.4,j.hp)}
{const g=wit('knife',2);const f=foe(g,'frost',2,4);put(g,'cuke',2,1,1);const e=run(g,.75);ok('острый нож: кружочек бьёт на 15, а не на 10',Math.abs((CFG.foes.frost.hp-f.hp)%15)<.01&&f.hp<CFG.foes.frost.hp,f.hp)}
{const a=mk('storm'),b=wit('brew');for(const g of[a,b]){foe(g,'frost',2,3);put(g,'cuke',2,2,2);S.open(g,2,2)}const d=g=>CFG.foes.frost.hp-g.foes[0].hp;ok('крутой рассол',Math.abs(d(b)/d(a)-1.35)<.01)}
{const a=mk('storm'),b=wit('warm');ok('тёплый погреб',b&&(()=>{for(const g of[a,b]){const j=put(g,'cuke',2,4,1);j.age=0;run(g,2)}return Math.abs(b.jars[idx(2,4)].age/a.jars[idx(2,4)].age-1.2)<.01})())}
{const g=wit('hand',2);ok('лёгкая рука: закатка на 30% дешевле',S.upCost(g,'cab',1)===35,S.upCost(g,'cab',1))}
{const g=wit('ready');g.salt=500;S.place(g,'cuke',2,2);const j=g.jars[idx(2,2)];j.age=999;ok('сразу с шарфом: второй уровень, а соль за него не вернут',j.lv===2&&j.hp===160&&S.spent(g,j)===50)}
{const g=wit('bottom');const e=[];for(let c=0;c<4;c++){put(g,'cuke',1,c,1);S.open(g,1,c)}ok('двойное дно: возвращается каждая четвёртая',!g.jars[idx(1,0)]&&!g.jars[idx(1,2)]&&g.jars[idx(1,3)]&&g.jars[idx(1,3)].lv===1&&g.jars[idx(1,3)].age===0)}
{const g=wit('fame');const f=foe(g,'spore',2,8);f.hp=0;S.step(g);ok('слава о погребе: очков на четверть больше',g.score===13,g.score)}
{const g=wit('giving');const f=foe(g,'frost',2,3);put(g,'cuke',2,2,1);S.open(g,2,2);f.hp=.1;g.salt=0;run(g,.2);ok('щедрый засол',g.stats.salted===1||g.foes.length,g.salt)}
// Вызов дня
{const a=S.daily('2027-03-05'),b=S.daily('2027-03-05');ok('вызов дня одинаков для всех',JSON.stringify(a)===JSON.stringify(b));let good=1;const seen=new Set();for(let i=0;i<800;i++){const d=new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10),q=S.daily(d),lv=CFG.levels[q.level];seen.add(q.level);
if(lv.endless||q.level<4||new Set(q.twist).size!==2||q.twist.includes(undefined)||Object.keys(q.tricks).length!==2||(q.twist.includes('dark')&&(lv.dark||lv.dusk))||(q.twist.includes('catless')&&(lv.task.stat==='paw'||q.tricks.mint))||(q.twist.includes('crowd')&&q.twist.includes('stingy')))good=0}ok('восемьсот дней без нелепых сочетаний',good&&seen.size===11,seen.size)}
{const g=S.create({seed:1,level:at('horse'),twist:['mice','blizzard']});ok('помехи меняют расписание',g.queue.filter(q=>q.mice).length===5&&g.queue.filter(q=>q.storm).length===3);const h=S.create({seed:1,level:at('horse'),twist:['tough','catless']});const f=foe(h,'spore',2,8);S.spawn(h,'spore',2,8);ok('толстая шкура и без кота',h.foes[h.foes.length-1].hp===143&&!h.cat&&S.canCat(h)==='no')}
// Серия дней и заказы
const won=(d,o={})=>{const g=S.create(S.daily(d));g.status='won';g.score=1000;Object.assign(g.stats,o);return g};
{const p=P.clean(null,CFG);const a=P.add(p,won('2027-01-30'),S);ok('первая победа дня: приз и серия',a.day===500&&p.day.run===1&&p.day.best===a.sum&&!Object.keys(p.lids).length&&!Object.keys(p.best).length);const b=P.add(p,won('2027-01-30'),S);ok('вторая за день уже без приза',b.day===0&&p.day.run===1);
const c=P.add(p,won('2027-01-31'),S),d=P.add(p,won('2027-02-01'),S);ok('дни подряд, даже через край месяца',c.day===600&&d.day===700&&p.day.run===3);ok('серия жива на следующий день и сгорает через один',P.run(p,'2027-02-02')===3&&P.run(p,'2027-02-03')===0);const e=P.add(p,won('2027-02-05'),S);ok('после пропуска заново, лучшая помнится',e.day===500&&p.day.run===1&&p.day.most===3)}
{const p=P.clean(null,CFG);ok('три разных заказа сразу',new Set(p.orders.list.map(o=>o.k)).size===3);const o=p.orders.list.map(q=>q.k),g=S.create({level:0});g.status='lost';g.stats[o[0]]=5;P.add(p,g,S);P.add(p,g,S);ok('копится и за проигранный бой',p.orders.list.find(q=>q.k===o[0]).have===10);const was=p.points,q=P.add(p,g,S);ok('готов: очки сразу, на его месте новый',q.orders===250&&p.points>=was+250&&p.orders.done===1&&p.orders.list.length===3&&new Set(p.orders.list.map(q=>q.k)).size===3)}
{const p=P.clean(null,CFG);const big=Object.fromEntries(Object.keys(P.ORDERS).map(k=>[k,9999]));let good=1;for(let i=0;i<40;i++){const g=won('2027-01-30',big);P.add(p,g,S);if(p.orders.list.length!==3||new Set(p.orders.list.map(q=>q.k)).size!==3)good=0}ok('сорок боёв подряд заказы не кончаются и не двоятся',good&&p.orders.done===120&&p.orders.list.every(o=>o.pay===550&&o.n>0));
const z=P.unpack(P.pack(p),CFG);ok('код переноса хранит серию и заказы',JSON.stringify(z)===JSON.stringify(p));ok('битые заказы чинятся',P.clean({v:3,orders:{list:[{k:'x'},null,{k:'raised',n:-4,pay:1e9}]},day:{won:'завтра',run:'9'}},CFG).orders.list.length===3)}
// Новые банки
const box=(...d)=>{const g=S.create({seed:9,level:at('storm'),deck:['cuke','cab',...d]});g.queue=[{t:9999,kind:'spore',row:0}];g.next=0;return g};
{const g=box('mush');put(g,'mush',2,0,1).cd=8;g.salt=0;run(g,24.2);ok('грузди: по 8 соли каждые восемь секунд',Math.abs(g.salt-24.2*CFG.drip-24)<1.5&&g.stats.earned===24,g.salt)}
{const g=box('kvas');put(g,'kvas',2,0,1);const a=foe(g,'spore',2,5),b=foe(g,'spore',2,5.4),c=foe(g,'spore',2,8);const e=run(g,1.4);ok('квас: пробка падает в самую гущу',a.hp===84&&b.hp===84&&c.hp===110&&e.some(q=>q.type==='plop'&&q.n===2),[a.hp,b.hp,c.hp].join());ok('и пена замедляет',a.foam>0&&!(c.foam>0))}
{const g=box('kvas');put(g,'kvas',2,0,1);const f=foe(g,'bee',2,5);run(g,1.4);ok('квас достаёт и летучих',f.hp<CFG.foes.bee.hp,f.hp)}
{const g=box('kvas');put(g,'kvas',2,0,3);const f=foe(g,'spore',1,5),h=foe(g,'spore',2,5);run(g,1.4);ok('квас в короне накрывает соседние ряды',f.hp<110&&h.hp<110)}
{const g=box('kvas');put(g,'kvas',2,0,1);const f=foe(g,'snowman',2,5);const e=run(g,1.6);ok('в снеговике пробка вязнет',f.hp===300&&e.some(q=>q.type==='poof'))}
{const g=box('kvas');put(g,'kvas',2,3,1);const f=foe(g,'spore',2,3.9);f.hp=1e4;run(g,.4);ok('вплотную квас не стреляет',!g.lobs.length&&f.hp===1e4)}
{const g=box('apple');put(g,'apple',2,0,1);const l=[4,5,6].map(x=>foe(g,'spore',2,x)),up=foe(g,'bee',2,5);run(g,2.2);ok('яблоко сбивает всех в ряду по разу, а летучих не достаёт',l.every(f=>f.hp===65)&&up.hp===70,l.map(f=>f.hp).join());ok('и отбрасывает',l[2].x>6,l[2].x)}
{const g=box('apple');put(g,'apple',2,0,1);const l=[4,4.5,5].map(x=>foe(g,'mouse',2,x));run(g,1.6);ok('яблоко давит мышей',l.every(f=>f.hp<=0))}
{const g=box('apple');put(g,'apple',2,0,1);const a=foe(g,'snowman',2,4),b=foe(g,'spore',2,6);run(g,1.8);ok('в снеговике яблоко застревает',a.hp===300&&b.hp===110)}
{const g=box('apple');put(g,'apple',2,0,3);const l=[1,2,3].map(r=>foe(g,'spore',r,5));run(g,1.6);ok('яблоки в короне катятся по трём рядам',l.every(f=>f.hp===15),l.map(f=>f.hp).join())}
{const g=box('apple');const l=[0,1,2,3].map(r=>foe(g,'spore',r,6));put(g,'apple',2,2,2);S.open(g,2,2);run(g,1.2);ok('вскрытие яблок: три ряда',l[0].hp===110&&l[1].hp<110&&l[2].hp<110&&l[3].hp<110)}
{const g=box('mush');g.salt=999;ok('банку не из набора не поставить',S.place(g,'horse',1,1)==='no'&&S.place(g,'mush',1,1)==='')}
{const all=S.recipes;ok('рецепты: на первых сценах их нет, дальше только открытые',all.length===6&&S.pool(1,all).length===1&&S.pool(3,all).length===8&&S.pool(3,[]).length===2&&S.pool(at('boss'),['kvas']).length===7);const g=S.create({level:at('boss'),deck:S.pool(at('boss'),all)});ok('больше шести в бой не взять',g.deck.length===6)}
{let good=1;const seen=new Set();for(let i=0;i<400;i++){const q=S.daily(new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10)),lv=CFG.levels[q.level],n=q.deck.filter(k=>S.recipes.includes(k));seen.add(n[0]);if(n.length!==1||q.deck.length>6||(lv.task.stat==='chain'&&!q.deck.includes('adj')))good=0}ok('в вызове дня всегда гостит один новый рецепт',good&&seen.size===6)}
{const p=P.clean({v:3,orders:{done:1},deck:['kvas','x','cuke']},CFG);ok('рецепты открываются за заказы',P.known(p,CFG).length===0&&p.deck.join()==='kvas,cuke');const g=S.create({level:0});g.status='lost';g.stats[p.orders.list[0].k]=999;const q=P.add(p,g,S);ok('и об этом говорят в итогах',q.recipes.join()==='mush'&&P.known(p,CFG).join()==='mush')}
// Двор
const yard=(seed=9)=>{const g=S.create({seed,level:at('yard')});g.queue=[{t:9999,kind:'spore',row:0}];g.next=0;g.drifts.fill(null);g.lamp.r=g.lamp.tr=4;g.lamp.c=g.lamp.tc=8;g.salt=999;return g};
{const g=S.create({seed:3,level:at('yard')});ok('во дворе сразу лежат сугробы и стоит жаровня',g.drifts.filter(Boolean).length===8&&!!g.lamp&&!g.dim);const i=g.drifts.findIndex(Boolean);g.salt=999;ok('в сугроб банку не поставить',S.place(g,'cuke',S.rowOf(i),S.colOf(i))==='snow')}
{const g=yard();g.drifts[idx(2,4)]={melt:0};g.drifts[idx(0,4)]={melt:0};S.carry(g,2,4);const e=run(g,8);ok('жаровня топит сугроб рядом, а дальний лежит',!g.drifts[idx(2,4)]&&!!g.drifts[idx(0,4)]&&e.some(q=>q.type==='thaw')&&g.stats.thawed===1)}
{const g=yard();g.drifts[idx(2,3)]={melt:0};put(g,'cuke',2,2,1);S.open(g,2,2);ok('рассол смывает сугроб',!g.drifts[idx(2,3)])}
{const g=yard();put(g,'cuke',2,2,1);put(g,'cuke',4,2,1);S.carry(g,4,2);run(g,1.5);g.warn=.01;run(g,.2);ok('у жаровни банка не мёрзнет, а поодаль мёрзнет',g.jars[idx(2,2)].ice>0&&!(g.jars[idx(4,2)].ice>0));ok('метель наметает сугробы',g.drifts.filter(Boolean).length===4)}
{const g=yard();put(g,'cuke',2,0,1);const a=foe(g,'spore',2,5),b=foe(g,'spore',3,5);a.hp=b.hp=1e4;g.wind={warn:0,t:9,way:1};run(g,3);ok('ветер сносит дольки на соседний ряд',a.hp===1e4&&b.hp<1e4&&g.stats.bent>0)}
{const g=yard();put(g,'cuke',2,0,1);const a=foe(g,'spore',2,2);a.hp=1e4;g.wind={warn:0,t:9,way:1};run(g,1.5);ok('вблизи долька летит прямо',a.hp<1e4)}
{const g=yard();put(g,'cuke',2,3,1);const f=foe(g,'goat',2,4.3);f.hp=1e4;const e=run(g,4);ok('коза перепрыгивает первую банку',e.some(q=>q.type==='leap')&&f.x<3&&g.stats.leapt===1,f.x)}
{const g=yard();put(g,'cab',2,3,1);const f=foe(g,'goat',2,4.3);f.hp=1e4;const e=run(g,4);ok('капусту коза не перепрыгивает, а ест',!e.some(q=>q.type==='leap')&&f.eating&&f.x>3)}
{const crash=(set)=>{const g=yard();set(g);const f=foe(g,'sled',2,7.5);f.hp=1e4;f.ride=true;const e=run(g,5);return[g,f,e.find(q=>q.type==='crash')]};
let [g,f,e]=crash(g=>put(g,'cuke',2,3,1));ok('санки врезаются в банку и калечат её',e.how==='jar'&&!f.ride);
[g,f,e]=crash(g=>put(g,'cab',2,3,1));ok('капуста держит удар саней',e.how==='cab');
[g,f,e]=crash(g=>{g.drifts[idx(2,4)]={melt:0}});ok('в сугробе санки опрокидываются, а сугроб разлетается',e.how==='snow'&&!g.drifts[idx(2,4)]&&g.stats.spilled===1);
[g,f,e]=crash(()=>0);ok('у бочек санки встают сами',e.how==='stop'&&f.x>CFG.gate)}
{const g=yard();put(g,'cuke',2,3,1);S.spawn(g,'finch',2,6);g.foes[0].hp=1e4;const e=run(g,12);ok('снегирь морозит первую банку',e.some(q=>q.type==='bomb'&&q.ok&&q.jar)&&g.stats.frozen===1);const h=yard();S.carry(h,2,3);run(h,1.5);put(h,'cuke',2,3,1);S.spawn(h,'finch',2,6);h.foes[0].hp=1e4;const e2=run(h,12);ok('у жаровни снежок тает на лету',e2.some(q=>q.type==='bomb'&&!q.ok)&&!h.stats.frozen)}
{const g=yard();S.spawn(g,'kara',2,8);const f=g.foes[0],hp=f.hp,A=f.armor;f.x=6;put(g,'cuke',2,2,1);run(g,2);ok('доспех Карачуна держит дольки',f.hp===hp&&f.armor<A&&A-f.armor<30,A-f.armor);f.armor=10;f.x=3;S.open(g,2,2);const e=run(g,.3);ok('рассол ломает доспех, и Карачун оглушён',!f.armor&&f.dizzy>2&&e.some(q=>q.type==='shatter'))}
{ok('вызов дня бывает только в погребе',Array.from({length:200},(_,i)=>S.daily(new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10)).level).every(l=>!CFG.levels[l].yard))}
// Бабушкина книга
{
  const p=P.clean({},CFG), g=mk();
  ok('старый профиль начинает с пустой книги печатей', !p.stamps.length && !p.stamp);
  S.place(g,'cuke',1,2);
  g.barrel=1; g.status='won';
  const earned=P.add(p,g,S).newStamps;
  ok('за один бой открываются сразу три печати',earned.length===3 && ['garden','last','sealed'].every(k=>earned.includes(k)));
  ok('повтор не выдаёт те же награды',!P.add(p,g,S).newStamps.length);
  p.stamp='garden';
  const q=P.unpack(P.pack(p),CFG);
  ok('код переноса сохраняет выбранную печать',q.stamp==='garden' && q.stamps.length===3);
  const r=P.clean({stamps:['cat','cat','constructor'],stamp:'salt'},CFG);
  ok('дубли, чужие ключи и закрытая печать отброшены',r.stamps.length===1 && !r.stamp);
  ok('при слиянии остаются обе коллекции',P.merge(q,r).stamps.length===4);
  const old=P.clean({sum:{series:15},lids:Object.fromEntries(CFG.levels.filter(l=>!l.yard&&!l.endless).map(l=>[l.id,7]))},CFG);
  ok('серия и сюжетные крышки зачтены задним числом',old.stamps.includes('chain') && old.stamps.includes('cellar'));
}
{
  const p=P.clean({},CFG),g=mk();
  S.place(g,'cuke',1,2);S.place(g,'cab',1,3);g.status='won';
  ok('вторая разновидность банки мешает огуречному достижению',!P.add(p,g,S).newStamps.includes('garden'));
  const h=mk();h.salt=2000;run(h,.1);h.salt=1;
  for(let i=0;i<5;i++){put(h,'cuke',i,2,2);h.salt=700;S.raise(h,i,2)}
  h.status='lost';
  const stamps=P.add(p,h,S).newStamps;
  ok('при поражении учтены пик соли и пять корон',stamps.includes('salt') && stamps.includes('king'));
}
{
  const g=mk('cat');g.cat.nap=0;
  for(let i=0;i<10;i++)foe(g,'spore',1,4+i*.1).hp=1;
  foe(g,'spore',1,6).hp=999;
  S.cat(g,1);run(g,2);
  ok('Котострофа считает только побеждённых за забег',g.stats.catKills===10 && g.stats.paw===11 && P.add(P.clean({},CFG),g,S).newStamps.includes('cat'));
  g.cat.nap=0;S.cat(g,1);
  ok('новый забег начинается с нуля',g.cat.kills===0 && g.stats.catKills===10);
}
{
  const g=mk();g.kegs[1]=false;g.barrel=4;foe(g,'spore',1,CFG.gate-.1);run(g,.2);
  ok('в отчёте ряд прорыва, даже если ближайшая бочка в соседнем',g.lastLeak?.row===1 && g.lastLeak.kind==='spore');
}

{const m=(mode,x={})=>S.create({seed:3,level:0,mode,...x}),hp=q=>{S.spawn(q,'spore',2,6);return q.foes.at(-1).hp};ok('сложность меняет здоровье врагов',hp(m('easy'))<hp(m('norm'))&&hp(m('norm'))<hp(m('hard'))&&hp(m('norm'))===CFG.foes.spore.hp);
ok('вызов дня и долгая зима всегда обычные',S.create({...S.daily('2026-12-29'),mode:'hard'}).mode==='norm'&&S.create({seed:1,level:CFG.levels.findIndex(l=>l.endless),mode:'hard'}).mode==='norm'&&m('чушь').mode==='norm');
const h=m('hard');h.score=100;ok('в стужу очков в полтора раза больше',S.points(h).sum===150&&S.points(h).k===1.5);
const k=S.create({seed:3,level:CFG.levels.findIndex(l=>l.id==='kara'),mode:'hard'});S.spawn(k,'kara',2,8);ok('в стужу и доспех крепче',k.foes[0].armor>CFG.foes.kara.armor)
const p=P.clean({v:3},CFG),w=m('hard');w.status='won';w.beat={spore:19};w.made={cuke:15};let q=P.add(p,w,S);ok('победа в стужу отмечена и не добавляет крышек',(p.lids.first&8)===8&&S.lids(w).filter(Boolean).length===[1,2,4].filter(b=>p.lids.first&b).length);ok('альбом считает и вписывает заметку',p.beat.spore===19&&q.newNotes.join()==='cuke'&&q.notes===100,q.newNotes);
const w2=m('norm');w2.beat={spore:3};q=P.add(p,w2,S);ok('заметка о враге даётся один раз',q.newNotes.join()==='spore'&&P.add(p,w2,S).newNotes.length===0);const c=P.unpack(P.pack(p),CFG);ok('альбом переживает код профиля',c.beat.spore===25&&c.made.cuke===15&&c.lids.first===p.lids.first)
const o=m('norm');delete o.mode;delete o.beat;delete o.made;S.place(o,'cuke',2,2);S.spawn(o,'spore',2,3);o.foes[0].hp=1;run(o,8);ok('старый сохранённый бой доигрывается',o.beat?.spore>=1&&o.made.cuke===1&&S.points(o).k===1)}
// Совместимость версий с альбомом и с книгой.
{
  const g = S.create({level:0,seed:721,mode:'hard'});
  S.place(g,'cuke',1,2);
  g.status='won';
  const p=P.clean({made:{cuke:14}},CFG);
  const q=P.add(p,g,S);
  ok('за один бой выдаются и заметка, и печати',q.newNotes.join()==='cuke' && q.newStamps.includes('garden') && q.newStamps.includes('sealed'));
  ok('за заметку ровно одна выплата',p.points===q.sum+q.orders+100 && P.add(p,g,S).notes===0);
  p.stamp='garden';
  const old=P.clean({stamps:['king'],beat:{goat:9},made:{cuke:10},lids:{first:7}},CFG);
  const both=P.unpack(P.pack(P.merge(p,old)),CFG);
  ok('снежинка, печати и счётчики переживают объединение',both.lids.first===15 && both.stamp==='garden' && both.stamps.includes('king') && both.made.cuke===16 && both.beat.goat===9);
  const lids=Object.fromEntries(CFG.levels.filter(l=>!l.endless&&!l.yard).map(l=>[l.id,15]));
  ok('снежинки не мешают собрать все крышки',P.clean({lids},CFG).stamps.includes('cellar'));
}
{
  const g=mk(); S.place(g,'cuke',1,2); run(g,1);
  delete g.mode; delete g.beat; delete g.made;
  g.stats.cukes=1;
  const saved=JSON.parse(JSON.stringify(g));
  const q=S.restore(saved);
  ok('в старом бою остаются ход волн и счёт огурцов',q.mode==='norm' && q.made.cuke===1 && q.rng===g.rng && q.t===g.t && q.next===g.next);
  S.place(q,'cuke',2,2);S.restore(q);
  ok('повторная загрузка не удваивает счётчик',q.made.cuke===2);
  const h=S.create({mode:'hard',level:0,seed:27}); S.place(h,'cuke',1,2);
  delete h.stats.peak; delete h.stats.kings; delete h.stats.catKills;
  const resumed=S.restore(JSON.parse(JSON.stringify(h)));
  resumed.status='won';
  ok('в бою из альбома сохраняются Стужа и прогресс печати',resumed.mode==='hard' && P.add(P.clean({},CFG),resumed,S).newStamps.includes('garden'));
}
// 0.4. Рецепты, соседство, серии и пробная ночь.
{
  const recipes = n => P.known(P.clean({orders:{done:n}},CFG),CFG);
  ok('новые рецепты открываются после 3, 6 и 10 заказов',
    ['tomato','clove','onion'].every((k,i)=>!recipes([2,5,9][i]).includes(k) && recipes([3,6,10][i]).includes(k)));
  ok('прежние рецепты остаются на своих местах',
    ['mush','apple','kvas'].every((k,i)=>recipes([2,5,9][i]).includes(k)));
  const g=S.trial();
  ok('проба даёт шесть банок без заказов и ремонта',g.trial && g.deck.length===6 && ['tomato','clove','onion'].every(k=>g.deck.includes(k)) && !g.kit.length && !Object.keys(g.home).length);
  for(const [r,k] of ['tomato','clove','onion'].entries()){
    S.place(g,k,r,0);const j=g.jars[idx(r,0)];g.salt=500;
    j.age=90;S.raise(g,r,0);j.age=90;S.raise(g,r,0);
    ok(k+' закатывается до короны',j.lv===3);
  }
}
{
  const g=mk();const j=put(g,'tomato',2,0);const a=foe(g,'spore',2,4),b=foe(g,'spore',2,4.4);
  put(g,'onion',3,1);ok('диагональ не считается',!S.paired(g,2,0));
  const onion=put(g,'onion',2,1);ok('лук усиливает помидоры',S.paired(g,2,0));
  onion.ice=1;ok('замёрзшая пара не работает',!S.paired(g,2,0));onion.ice=0;
  run(g,1.4);
  ok('помидор накрывает группу и не даёт пену кваса',Math.abs(a.max-a.hp-32*1.3)<.01 && a.hp===b.hp && !b.foam);
  const h=mk();put(h,'tomato',2,0,3);const f=foe(h,'spore',1,4);run(h,1.5);
  ok('помидоры под короной бьют в соседний ряд',f.hp===f.max-64);
}
{
  const g=mk();const j=put(g,'clove',2,2);put(g,'cab',2,1);
  const f=foe(g,'frost',2,3.5),y=foe(g,'yeti',2,3.6);run(g,.25);
  ok('чеснок отталкивает гостя, но не босса',f.x>3.9 && y.x<=3.6);
  ok('капуста ускоряет следующий залп чеснока',j.cd<4.73);
  const h=mk();put(h,'clove',2,2,3);const snow=foe(h,'snowman',2,3.5);run(h,1);
  ok('снеговик не застревает навечно перед чесноком',snow.x<3.5);
}
{
  const bite=on=>{const g=mk(),j=put(g,'cab',2,3);if(on)put(g,'onion',1,3);foe(g,'spore',2,3.6);run(g,.5);return 600-j.hp};
  ok('лук ослабляет укусы на 30%',Math.abs(bite(true)/bite(false)-.7)<.01);
  const g=mk();put(g,'onion',2,3);const f=foe(g,'frost',2,4.2),y=foe(g,'yeti',2,4.2);S.open(g,2,3);
  ok('лук оглушает обычных врагов на две секунды',f.dizzy===2 && !y.dizzy);
}
{
  const g=mk();const j=put(g,'cab',1,3);j.hp=450;put(g,'mush',1,2);
  const c=put(g,'cuke',3,2);c.cd=1;put(g,'dill',4,2);run(g,.5);
  ok('грузди лечат капусту',Math.abs(j.hp-456)<.01);
  ok('укроп ускоряет огурец',Math.abs(c.cd-.375)<.01);
  put(g,'horse',2,1);put(g,'adj',2,2);const f=foe(g,'spore',2,7);
  S.open(g,2,1);ok('ряд вспыхивает от хрена рядом с аджикой',f.hp===f.max-52);
}
{
  const g=mk();put(g,'kvas',1,3);put(g,'cuke',1,4);put(g,'cuke',1,2,1,0);put(g,'cuke',2,4);
  S.open(g,1,3);
  ok('квас открывает только соседний зрелый огурец',g.stats.opened===2 && g.stats.volley===2 && g.jars[idx(1,2)] && g.jars[idx(2,4)]);
  const q=S.restore(JSON.parse(JSON.stringify(g)));S.open(q,2,4);
  ok('после перезагрузки цепочка продолжается',q.combo.n===3 && S.points(q).volley===30);
  run(q,2.6);put(q,'cuke',0,2);S.open(q,0,2);
  ok('после 2,5 секунды цепочка начинается заново',q.combo.n===1 && q.stats.volley===3 && q.stats.bonus===30);
}
{
  const g=mk();let cap=true;
  for(let i=0;i<5;i++){
    const j=put(g,'cuke',i,1),x=foe(g,'frost',i,1.5),n=Math.min(3,i),before=g.salt,back=S.refund(g,j),base=S.refund({...g,combo:null},j);
    S.open(g,i,1);
    if(Math.abs(x.max-x.hp-30*(1+.15*n))>.001 || back!==base+n*5 || g.salt!==before+back)cap=false;
  }
  ok('с четвёртой банки бонус больше не растёт',cap && g.stats.bonus===90);
  const h=mk();const f=foe(h,'frost',2,3.5);put(h,'cuke',2,2);put(h,'cuke',2,4);
  S.open(h,2,2);S.open(h,2,4);const before=f.hp;run(h,.5);
  ok('на пересечении луж теряется ещё 6 здоровья в секунду',Math.abs(before-f.hp-3)<.01);
}

{
  const g=mk('open'),j=put(g,'cuke',2,2),f=foe(g,'spore',2,3);
  ok('первая подсказка не зовёт зря вскрывать банку',!S.opening(g));
  f.hp=10;ok('подсказка выбирает банку, которая добьёт врага',S.opening(g)?.id===j.id);
  j.ice=1;ok('замороженную банку не предлагают',!S.opening(g));j.ice=0;
  S.open(g,2,2);put(g,'cuke',2,3);ok('после первого вскрытия подсказка молчит',!S.opening(g));
}
// 0.5: банка на пробу
{const m=x=>S.create({seed:3,level:at('open'),loan:'mush',...x}),g=m();g.salt=900;ok('пробная банка есть в наборе один раз',g.deck.join()==='cuke,mush'&&m({deck:['cuke','mush']}).deck.join()==='cuke,mush'&&m({loan:'чушь'}).loan===undefined);
ok('ставится и закатывается',S.place(g,'mush',2,2)===''&&S.place(g,'cuke',1,2)==='');g.jars[idx(2,2)].age=99;ok('грузди закатали',S.raise(g,2,2)==='');g.jars[idx(2,2)].age=99;S.open(g,2,2);
const p=P.clean({v:3},CFG);p.orders.list=['raised','opened','salted'].map(k=>({k,n:12,have:0,pay:100}));g.stats.raised=3;P.add(p,g,S);
ok('пробная банка не двигает заказы и альбом',p.orders.list[0].have===2&&p.orders.list[1].have===0&&!p.made.mush&&p.made.cuke===1,JSON.stringify([p.orders.list.map(o=>o.have),p.made]));
const h=S.restore(JSON.parse(JSON.stringify(m())));S.place(h,'mush',2,2);ok('проба переживает сохранение',h.loan==='mush'&&h.stats.placed===1&&!h.made.mush);
const t=m();put(t,'mush',2,2);foe(t,'spore',2,3).hp=5;ok('подсказка не зовёт вскрывать пробные грузди',!S.opening(t));put(t,'cuke',1,2);const q=S.opening(t);ok('подсказка знает клетку и радиус',q&&q.r===1&&q.c===2&&q.reach===CFG.open.reach[0])}
// «Последний рассол»: у каждого расклада есть решение, а спешка и ожидание проигрывают
{const go=(i,seq)=>{const g=S.puzzle(i);let n=0;while(g.status==='play'&&g.t<90){if(n<seq.length&&g.t>=seq[n][0]){if(S.open(g,seq[n][1],seq[n][2]))return g;n++}S.step(g);g.events.length=0}return g};
const SOLVED={near:[[10,2,3],[21,1,4],[25,3,4]],fire:[[9,0,2],[20,2,4],[35,2,3]],crown:[[5,0,4],[8,4,4],[30,2,2]]};
for(const [i,q] of CFG.puzzles.entries()){const seq=SOLVED[q.id],won=go(i,seq),wide=[-.7,.7].every(d=>go(i,seq.map(([t,r,c])=>[t+d,r,c])).status==='won');
ok(`расклад «${q.name}» решается`,won.status==='won'&&won.barrel===CFG.barrel&&wide,won.t.toFixed(0)+' с');ok('и только тремя вскрытиями',[0,1,2].every(n=>go(i,seq.filter((_,k)=>k!==n)).status!=='won'));ok('без вскрытий и наспех не решить',go(i,[]).status==='lost'&&go(i,seq.map(([,r,c],n)=>[1.5+n*.1,r,c])).status==='lost')}
const g=S.puzzle(2),n=g.jars.filter(Boolean).length;ok('в мини-игре нельзя ставить и закатывать',S.place(g,'cuke',2,5)==='no'&&(g.salt=999,S.raise(g,2,2)==='no'));S.open(g,2,2);ok('соседи кваса открылись даром',g.puzzle.left===2&&g.jars.filter(Boolean).length===n-3);S.open(g,0,4);S.open(g,4,4);const h=S.puzzle(0);for(const [r,c] of [[2,3],[1,4],[3,4]])S.open(h,r,c);ok('четвёртой попытки нет',S.open(h,2,1)==='spent'&&h.jars[idx(2,1)]);
const p=P.clean({v:3,riddles:255},CFG),a=P.clean({v:3,riddles:1},CFG),b=P.clean({v:3,riddles:4},CFG);ok('наклейки живут в профиле и сливаются',p.riddles===7&&P.merge(a,b).riddles===5&&P.unpack(P.pack(b),CFG).riddles===4&&P.clean({v:3},CFG).riddles===0)}
console.log(bad?`ИТОГ: ${bad} провалов`:'ИТОГ: все правила на месте');
if(bad)process.exitCode=1; // чтобы упавшая проверка остановила выкладку
