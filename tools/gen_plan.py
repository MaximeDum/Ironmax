# Génère plan.json — base du programme Ironmax jusqu'au 27 juin 2027.
# Vélo en % FTP (FTP de référence 255 W pour les semaines 7-11 reprises du dashboard), course en % VMA,
# natation au ressenti (4 séances en rotation). Lancer : python3 tools/gen_plan.py
import json,datetime as dt
F=255
pw=lambda w: round(w/F,3)
TPL={
"Base 1":[("nat","nat","nat","Natation",0,"matin"),("ss","ss","velo","Sweet spot",0,"soir"),("mA","muscuA","muscu","Muscu A",1,"matin"),("tempo","tempo","velo","Z2 (+ touche de tempo)",1,"soir"),("seuil","seuil","course","Seuil course",2,"soir"),("mB","muscuB","muscu","Muscu B",3,"matin"),("ef","ef","velo","Endurance de force",3,"soir"),("long","long","velo","Sortie longue vélo",5,"matin"),("lrun","longrun","course","Sortie longue course",6,"matin")],
"Base 2":[("nat","nat","nat","Natation",0,"matin"),("thr","thr","velo","Seuil vélo",0,"soir"),("mA","muscuA","muscu","Muscu A",1,"matin"),("tempo","tempo","velo","Z2 (+ touche de tempo)",1,"soir"),("seuil","seuil","course","Seuil course",2,"soir"),("mB","muscuB","muscu","Muscu B",3,"matin"),("ef","ef","velo","Endurance de force",3,"soir"),("frun","z2run","course","Footing Z2 (midi)",4,"midi"),("long","long","velo","Sortie longue vélo",5,"matin"),("lrun","longrun","course","Sortie longue course",6,"matin")],
"Build":[("nat","nat","nat","Natation",0,"matin"),("ss","ss","velo","Sweet spot",0,"soir"),("mA","muscuA","muscu","Muscu A (allégée)",1,"matin"),("im","im","velo","Allure Ironman",1,"soir"),("seuil","seuil","course","Seuil course",2,"soir"),("mB","muscuB","muscu","Muscu B (allégée)",3,"matin"),("nat2","nat","nat","Natation 2",3,"midi"),("mp","marathon","course","Allure marathon",4,"midi"),("long","brick","velo","Sortie longue + enchaînement",5,"matin"),("lrun","longrun","course","Sortie longue course",6,"matin")],
"Spécifique":[("nat","nat","nat","Natation",0,"matin"),("ss","ss","velo","Sweet spot (rappel)",0,"soir"),("mA","muscuA","muscu","Muscu A (entretien)",1,"matin"),("im","im","velo","Allure Ironman",1,"soir"),("seuil","seuil","course","Seuil course",2,"soir"),("mB","muscuB","muscu","Muscu B (entretien)",3,"matin"),("ow","ow","nat","Natation continue (piscine)",3,"midi"),("z2run","z2run","course","Footing Z2",4,"soir"),("long","sim","velo","Simulation de course",5,"matin"),("lrun","longrun","course","Sortie longue course",6,"matin")],
"Affûtage":[("nat","nat","nat","Natation",0,"matin"),("mA","muscuA","muscu","Muscu légère",1,"matin"),("im","im","velo","Rappels allure IM",1,"soir"),("mp","marathon","course","Rappels allure marathon",2,"soir"),("ow","ow","nat","Natation continue (piscine)",3,"midi"),("long","long","velo","Sortie vélo",5,"matin"),("lrun","longrun","course","Footing",6,"matin")],
}
import re as _re
SVON=[False]
def SV(sets):
    # allure seuil tirée du seuil réel (≈ 0,81 VMA) ; blocs courts un peu plus vite. La progression vient de la règle
    # « 2 séances validées → −4 s/km » et du retest VMA, pas du programme.
    m=_re.search(r"(\d+)\s*['’]",str(sets).split("×")[-1]);r=int(m.group(1)) if m else 12
    return .83 if r<=8 else .82 if r<=12 else .81
def S(id,min,l=None,**p):
    if SVON[0] and id=="seuil" and p.get("sets") and "v" in p: p["v"]=SV(p["sets"])
    return dict(id=id,min=min,l=l,p=p)
VO2=lambda sets:{"cond":"ftpTestBelow","k":"vo2","l":"VO2max (FTP < 265 W au test)","p":{"sets":sets,"w":1.12,"rec":"4'"}}
NAT=lambda var,m,light=0: S("nat",{1:40,2:50,3:50,4:45}[var] if not light else 35,None,var=var,m=m,light=light)
W={}
# --- Base 1 : reprise du programme validé (dashboard Polar Track) ---
SD={}
SD[7]=[NAT(1,1500,1),S("ss",0,"Annulé (vélo chez le garagiste)",cancel=1),S("mA",40,"Muscu A légère",light=1),S("tempo",40,"Z2 facile",w=pw(165)),S("seuil",50,"Test VMA 6'",test="VMA"),S("mB",40,"Muscu B légère",light=1),S("ef",45,None,sets="3×6'",w=pw(200),rec="4'"),S("long",195,None,z2=pw(170),blocks="1×40'",w=pw(230)),S("lrun",80,None,v=.66,blk="15' progressif en fin de sortie")]
W[8]=[NAT(2,2400),S("ss",80,None,sets="3×18'",w=pw(232),rec="5'"),S("mA",60),S("tempo",70,None,tempo="10'",w=pw(210)),S("seuil",60,None,sets="4×8'",v=.80,rec="2'"),S("mB",60),S("ef",65,"Over-unders",sets="3×12'",ou=[pw(230),pw(257)],oud=[2,1],rec="4'",rpm="85–90"),S("long",200,None,z2=pw(170),blocks="2×25'",w=pw(228)),S("lrun",80,None,v=.66,blk="15' tempo en fin de sortie")]
W[9]=[NAT(3,2500),S("ss",85,None,sets="4×15'",w=pw(233),rec="5'"),S("mA",60),S("tempo",70,None,tempo="10'",w=pw(212)),S("seuil",60,None,sets="3×12'",v=.81,rec="2'30"),S("mB",60),S("ef",75,None,sets="3×15'",w=pw(207),rec="4'",rpm="66–68"),S("long",210,None,z2=pw(172),blocks="2×30'",w=pw(230)),S("lrun",90,None,v=.66,blk="20' tempo en fin de sortie")]
W[10]=[NAT(4,2800),S("ss",90,None,sets="3×20'",w=pw(235),rec="5'"),S("mA",60),S("tempo",75,None,tempo="15'",w=pw(212)),S("seuil",60,None,sets="2×18'",v=.81,rec="3'"),S("mB",60),S("ef",75,"Over-unders",sets="3×15'",ou=[pw(230),pw(257)],oud=[2,1],rec="5'",rpm="85–90"),S("long",225,None,z2=pw(172),blocks="25' puis 60' en fin de sortie",w=pw(230),w2=pw(207)),S("lrun",95,None,v=.66,blk="15' tempo en fin de sortie")]
# semaine 11 réarrangée après un coup de fièvre (dim. 6 déc.) : Z2 lundi soir, sweet spot mardi soir, natation jeudi matin, muscu B jeudi soir
_n11=NAT(1,1800,1);_n11["p"].update(day=3,slot="matin")
SD[11]=[_n11,S("tempo",45,"Z2 facile (reprise)",w=pw(160),day=0,slot="soir"),S("mA",45,"Muscu A légère",light=1),S("ss",60,None,sets="2×15'",w=pw(232),rec="5'",day=1,slot="soir"),S("seuil",45,None,sets="2×8'",v=.80,rec="2'"),S("mB",45,"Muscu B légère",light=1,day=3,slot="soir"),S("ef",45,"Ramp test (ven. 11 déc.)",test="RAMP",day=4,slot="soir"),S("long",90,"Sortie vélo facile",z2=.62),S("lrun",60,"Footing 1h",v=.64)]
W[7]=[x if x["id"]!="seuil" else S("seuil",35,"Test VMA 6'",test="VMA") for x in W[8]]
W[11]=[S("ef",45,"Ramp test (ven. 11 déc.)",test="RAMP",day=4,slot="soir") if x["id"]=="ef" else S("long",90,"Sortie vélo facile",z2=.62) if x["id"]=="long" else x for x in W[10]]
SVON[0]=True
# --- Base 2 : monter la FTP (seuil varié), tempo et endurance de force en progression ---
B2=[ # thr(sets,w,rec,vo2) tempo ef(sets,w) long(min,blocks,w) seuil(sets,v,rec) lrun(min,blk) nat
 dict(thr=("2×15'",.95,"5'","4×4'"),tempo="15'",ef=("3×15'",.81),long=(210,"2×30'",.82),seuil=("2×15'",.84,"3'"),lrun=(90,"15' tempo en fin de sortie"),nat=(1,2600)),
 dict(thr=("3×12'",.98,"4'","5×4'"),tempo="15'",ef=("3×18'",.81),long=(225,"2×35'",.82),seuil=("3×10'",.87,"2'30"),lrun=(95,"20' tempo en fin de sortie"),nat=(2,2800)),
 dict(thr=("2×20'",.95,"5'","5×4'"),tempo="20'",ef=("2×25'",.82),long=(240,"3×30'",.82),seuil=("2×18'",.84,"3'"),lrun=(100,"15' tempo en fin de sortie"),nat=(3,3000)),
 dict(thr=("3×10'",1.02,"5'","6×4'"),tempo="20'",ef=("3×20'",.82),long=(240,"2×45'",.80),seuil=("4×8'",.88,"2'"),lrun=(100,"2×10' tempo en fin de sortie"),nat=(4,2600)),
 dict(thr=("2×20'",.97,"5'","6×4'"),tempo="20'",ef=("2×30'",.83),long=(255,"3×30'",.84),seuil=("3×12'",.86,"2'30"),lrun=(105,"20' tempo en fin de sortie"),nat=(2,3000)),
 dict(thr=("3×15'",.97,"5'","5×5'"),tempo="20'",ef=("3×20'",.83),long=(270,"2×50'",.80),seuil=("2×20'",.84,"3'"),lrun=(105,"25' tempo en fin de sortie"),nat=(3,3200)),
 dict(thr=("2×25'",.95,"5'","5×5'"),tempo="20'",ef=("2×30'",.84),long=(270,"90' continu",.80),seuil=("3×12'",.87,"2'30"),lrun=(110,"20' tempo en fin de sortie"),nat=(1,2800)), dict(thr=("2×25'",.97,"5'","5×5'"),tempo="20'",ef=("3×20'",.84),long=(270,"2×50'",.82),seuil=("2×20'",.86,"3'"),lrun=(110,"25' tempo en fin de sortie"),nat=(2,3000)),
]
def base2_retest():
    # S19 : semaine de décharge avec retests (toutes les séances de la semaine-type, allégées)
    return [NAT(1,2000,1),S("thr",45,"Retest FTP (ramp test)",test="RAMP"),S("mA",45,"Muscu A légère",light=1),S("tempo",60,"Z2 facile",w=.65),S("seuil",35,"Retest VMA 6'",test="VMA"),S("mB",45,"Muscu B légère",light=1),S("ef",45,None,sets="2×10'",w=.80,rec="4'"),S("long",150,None,z2=.68),S("lrun",60,None,v=.65)]
def base2(j,dl,n):
    if dl: return base2(min(j,6),False,n)
    c=B2[j];t=c["thr"]
    ss=[NAT(*c["nat"]),S("thr",75 if t[1]<1 else 70,None,sets=t[0],w=t[1],rec=t[2],alt=VO2(t[3])),S("mA",60),S("tempo",75,None,tempo=c["tempo"],w=.82),S("seuil",60,None,sets=c["seuil"][0],v=c["seuil"][1],rec=c["seuil"][2]),S("mB",60),S("ef",75,None,sets=c["ef"][0],w=c["ef"][1],rec="4'",rpm="65–70"),S("long",c["long"][0],None,z2=.70,blocks=c["long"][1],w=c["long"][2]),S("lrun",c["lrun"][0],None,v=.66,blk=c["lrun"][1])]
    if n>=15: ss.append(S("frun",40,"Footing Z2 (midi)",v=.66))
    return ss
# --- Build : sweet spot en 2 vagues, allure IM qui s'allonge, enchaînements ---
BU=[ # ss(sets,w,ou) im(sets,w,min) long(min,blocks,brick) seuil(sets,v) mp(sets,min) lrun(min,blk) nat,nat2
 dict(ss=("3×20'",.90,None),im=("2×30'",.75,105),long=(270,"2×45'","20'"),seuil=("3×10'",.86),mp=("3×10'",50),lrun=(110,"20' tempo en fin de sortie"),nat=(2,2800),nat2=(3,3000)),
 dict(ss=("3×25'",.90,None),im=("2×35'",.75,110),long=(285,"2×50'","25'"),seuil=("4×8'",.88),mp=("3×12'",55),lrun=(120,"3×8' allure marathon"),nat=(4,2800),nat2=(3,3000)),
 dict(ss=("2×40'",.88,None),im=("2×40'",.75,120),long=(300,"2×60'","30'"),seuil=("3×12'",.86),mp=("3×15'",60),lrun=(130,"3×10' allure marathon"),nat=(1,2800),nat2=(3,3200)),
 dict(ss=("4×15' en sur-sous (3' / 2')",None,(.95,.85)),im=("2×45'",.75,120),long=(300,"2×60'","30'"),seuil=("5×6'",.89),mp=("3×15'",60),lrun=(135,"25' tempo en fin de sortie"),nat=(2,3000),nat2=(3,3200)),
 dict(ss=("3×20'",.93,None),im=("3×30'",.75,125),long=(315,"2×70'","35'"),seuil=("3×12'",.87),mp=("2×25'",65),lrun=(150,"3×15' allure marathon"),nat=(4,3000),nat2=(3,3400)),
 dict(ss=("2×30'",.93,None),im=("2×50'",.75,130),long=(330,"2×75'","40'"),seuil=("3×15'",.86),mp=("2×30'",70),lrun=(140,"2×20' allure marathon"),nat=(2,3000),nat2=(3,3500)),
 dict(ss=("3×15'",.93,None),im=("2×40'",.75,115),long=(300,"2×60'","30'"),seuil=("4×8'",.88),mp=("3×15'",60),lrun=(150,"20' tempo en fin de sortie"),nat=(1,2800),nat2=(3,3200)),
]
def build(j,dl,n):
    if dl: return build(min(j,6),False,n)
    if False: return [NAT(1,2200,1),S("ss",60,None,sets="2×15'",w=.88,rec="5'"),S("mA",40,"Muscu A légère",light=1),S("im",60,None,sets="2×15'",w=.78,rec="5'"),S("seuil",45,None,sets="2×8'",v=.86,rec="2'"),S("long",180,None,z2=.70),S("lrun",70,None,v=.66)]
    c=BU[j];ss=c["ss"]
    ssd=S("ss",90,None,sets=ss[0],w=ss[1],rec="5'") if not ss[2] else S("ss",90,None,sets=ss[0],ou=list(ss[2]),rec="5'")
    return [NAT(*c["nat"]),ssd,S("mA",45),S("im",c["im"][2],None,sets=c["im"][0],w=c["im"][1],rec="5'"),S("seuil",60,None,sets=c["seuil"][0],v=c["seuil"][1],rec="2'"),S("mB",45),NAT(*c["nat2"]) | {"id":"nat2"},S("mp",50,"Footing Z2 + lignes droites",easy=1),S("long",c["long"][0],None,z2=.70,blocks=c["long"][1],w=.75,brick=c["long"][2]),S("lrun",c["lrun"][0],None,v=.66,blk=c["lrun"][1])]
# --- Spécifique : simulations, sweet spot en rappel décroissant ---
SP=[ # ss(sets) im(sets,w,min) sim(min,blocks,brick) seuil lrun(min,blk) ow
 dict(ss="3×15'",im=("2×45'",.75,120),sim=(360,"4h allure IM","40'"),seuil="2×12'",lrun=(100,"20' allure IM"),ow=3000),
 None, # EVG
 dict(ss="2×15'",im=("2×40'",.75,110),sim=(390,"5h allure IM","60'"),seuil="3×8'",lrun=(160,"75' allure IM"),ow=3500),
 dict(ss="2×15'",im=("3×25'",.75,110),sim=(375,"4h45 allure IM","50'"),seuil="2×12'",lrun=(150,"60' allure IM"),ow=3800),
 dict(ss="2×12'",im=("2×30'",.75,95),sim=(330,"3h30 allure IM","40'"),seuil="2×10'",lrun=(100,"20' allure IM"),ow=3800),
 dict(ss="2×10'",im=("2×20'",.75,80),sim=(240,"2h30 allure IM","30'"),seuil="2×8'",lrun=(90,"20' allure IM"),ow=3000),
]
def spec(j,dl,n):
    if dl: return spec(0,False,n)
    if False: return [NAT(1,2200,1),S("ss",60,None,sets="2×12'",w=.88,rec="5'"),S("im",75,None,sets="2×20'",w=.78,rec="5'"),S("seuil",45,None,sets="2×8'",v=.86,rec="2'"),S("long",150,None,z2=.70),S("lrun",75,None,v=.66)]
    c=SP[j]
    return [NAT(4,3000),S("ss",70,None,sets=c["ss"],w=.91,rec="5'"),S("mA",45),S("im",c["im"][2],None,sets=c["im"][0],w=c["im"][1],rec="5'"),S("seuil",55,None,sets=c["seuil"],v=.86,rec="2'30"),S("mB",45),S("ow",60,None,m=c["ow"]),S("z2run",45,None,v=.66),S("long",c["sim"][0],"Simulation : vélo + course",z2=.70,blocks=c["sim"][1],w=.75,brick=c["sim"][2]),S("lrun",c["lrun"][0],None,v=.66,blk=c["lrun"][1])]
def taper(j,n):
    if n==39: return [NAT(1,1500,1),S("im",50,None,sets="3×5'",w=.75,rec="3'"),S("mp",30,None,sets="3×4'",v=.66,rec="2'"),S("ow",25,"Eau libre · reconnaissance",m=1000),S("long",45,"Vélo 45' + check matériel",z2=.65),S("lrun",0,"IRONMAN · dim. 27 juin",race=1)]
    return [NAT(4,2500),S("im",[95,60][j],None,sets=["3×15'","3×8'"][j],w=.75,rec="4'"),S("mA",[40,30][j],"Muscu légère",light=1),S("mp",[50,40][j],None,sets=["3×8'","2×8'"][j],v=.66,rec="2'"),S("ow",45,None,m=[2500,2000][j]),S("long",[240,135][j],None,z2=.70,blocks=["3×20'","2×15'"][j],w=.75,brick=["15'",None][j]),S("lrun",[90,60][j],None,v=.66,blk=["20' allure marathon","10' allure marathon"][j])]

# --- Saison 2027 : tour du Léman (180 km) et triathlon M du 23 mai (course-entraînement) ---
def _set(ss,i,**kw):
    for k,x in enumerate(ss):
        if x["id"]==i: ss[k]=S(i,kw.pop("min",x["min"]),kw.pop("l",x.get("l")),**kw)
    return ss
LEMAN="Allure Ironman, FC ≤ 140 bpm, sans suivre un groupe trop rapide. Nutrition du jour J : 80-90 g de glucides/h, 500-750 ml/h. Enchaîne la course dès la descente du vélo."
def ovr(n,ss):
    LOOK="Sur le Look, sans capteur : à la FC. "
    if n==13:  # vacances dès le jeu. 24 déc. : charge normale, vélo sur le Look sans capteur → à la FC
        _set(ss,"ef",min=82,l="Look : endurance de force à la FC",z2=.64,look=1,txt=LOOK+"Z2 FC ≤ 135 bpm, avec 3 × 18' en gros braquet à 65-70 rpm, FC 140-145 bpm (≈ 223 W, comme le 17 déc.), récup 4'. En côte ou faux-plat montant si possible.")
        _set(ss,"long",min=225,l="Look : sortie longue à la FC",z2=.66,look=1,txt=LOOK+"3h45 en Z2, FC 125-138 bpm, avec 2 × 35' à FC 150-155 bpm (≈ 82 % FTP, comme les blocs à 226 W) en 2e moitié, récup 10'. Ravito : 60-80 g de glucides/h.")
        # piscine fermée lundi matin, train mercredi soir : muscu A lundi matin, mardi matin repos, seuil course mercredi matin, natation jeudi matin à la place de la muscu B, vendredi (Noël) repos
        _set(ss,"mA",day=0,slot="matin")
        _set(ss,"seuil",sets="3×10'",v=.87,rec="2'30",day=2,slot="matin")
        _set(ss,"nat",var=2,m=2800,light=0,day=3,slot="matin")
        _set(ss,"mB",l="Muscu B (sautée cette semaine)",cancel=1,day=3,slot="midi")
    if n==14:  # vacances de Noël : semaine pleine (du temps libre), vélo sur le Look sans capteur → à la FC ; décharge la semaine suivante
        _set(ss,"thr",min=75,l="Look : seuil 2×20' à la FC",z2=.64,look=1,txt=LOOK+"20' d'échauffement progressif, puis 2 × 20' à FC 158-163 bpm (récup 5' facile), puis Z2 jusqu'au bout. Sur route plate ou faux-plat montant pour tenir l'effort sans à-coups.")
        _set(ss,"tempo",min=75,l="Look : Z2 + 20' tempo à la FC",z2=.64,look=1,txt=LOOK+"Z2 FC ≤ 135 bpm, avec 20' à FC 145-150 bpm.")
        _set(ss,"ef",min=90,l="Look : endurance de force à la FC",z2=.64,look=1,txt=LOOK+"Z2 FC ≤ 135, avec 2 × 25' en côte ou gros braquet à 65-70 rpm, FC 148-153 bpm (récup 5').")
        _set(ss,"long",min=240,l="Look : sortie longue 4h à la FC",z2=.66,look=1,txt=LOOK+"4h en Z2, FC 125-138 bpm, avec 3 × 30' à FC 150-155 bpm (≈ 82 % FTP), récup 10'. Ravito : 60-80 g de glucides/h.")
        ss.append(S("frun",40,"Footing Z2 (vendredi)",v=.66))
    if n==33:  # sam. 15 mai : tour du Léman (180 km), la sortie clé, 6 semaines avant l'Ironman
        _set(ss,"long",min=400,l="Tour du Léman · 180 km",z2=.73,brick="30'",txt=LEMAN)
        _set(ss,"lrun",min=75,l="Footing facile (lendemain du Léman)",v=.66)
    if n==34:  # semaine du M : charge réduite en fin de semaine
        _set(ss,"im",min=90,l=None,sets="2×20'",w=.75,rec="5'")
        _set(ss,"seuil",min=45,l=None,sets="2×8'",v=.86,rec="2'")
        _set(ss,"long",min=60,l="Vélo 1h + activation (veille du M)",z2=.65,txt="Z2 facile avec 3×1' à allure de course M. Vérifie le vélo et prépare ton sac.")
        _set(ss,"lrun",min=150,l="Triathlon M · course-entraînement (dim. 23 mai)",txt="1,5 km · 40 km · 10 km. Natation régulière, vélo ≈ 85 % FTP (FC ≤ 160 bpm), course un peu plus vite que l'allure Ironman ; lâche-toi sur les 5 derniers km si les jambes répondent. En option : 1h de vélo Z2 après l'arrivée.")
    if n==35:  # récupération lundi-mardi après le M
        _set(ss,"ss",min=45,l="Récup : vélo Z2 facile",w=.62)
        _set(ss,"im",min=60,l="Récup : vélo Z2",w=.66)
    return ss
def phase(d):
    if d<=dt.date(2026,12,13): return "Base 1"
    if d<=dt.date(2027,2,21): return "Base 2"
    if d<=dt.date(2027,4,25): return "Build"
    if d<=dt.date(2027,6,6): return "Spécifique"
    return "Affûtage"
DL={7,11,15,19,23,28,32}   # schéma 3 semaines de charge / 1 de décharge (24-27 : 4 semaines, pour caler 32 = EVG) ; 14 = vacances de Noël en charge
weeks=[];ctr={}
for i in range(33):
    n=7+i;st=dt.date(2026,11,9)+dt.timedelta(weeks=i);ph=phase(st);dl=n in DL
    if n in W: ss=W[n]
    else:
        j=ctr.get(ph,0)
        if ph=="Spécifique": ctr[ph]=j+1
        elif not dl: ctr[ph]=j+1
        ss={"Base 2":base2,"Build":build,"Spécifique":spec}.get(ph,lambda j,dl,n:taper(j,n))(j,dl,n) if ph!="Affûtage" else taper(j,n)
        ss=ovr(n,ss)
    note={7:"Décharge · test VMA",11:"Décharge · ramp test FTP vendredi",12:"Si FTP < 265 W au test : VO2max le lundi",13:"Vacances dès jeudi : charge normale, vélo sur le Look à la FC",14:"Vacances : semaine pleine, vélo sur le Look à la FC · décharge la semaine suivante",15:"Décharge · reprise après les vacances",19:"Décharge · retests FTP + VMA",32:"Semaine allégée · EVG",33:"Tour du Léman samedi",34:"Triathlon M dimanche (entraînement)",35:"Récup lundi-mardi après le M",39:"Semaine de course"}.get(n,"Décharge" if dl else "")
    test={11:"Ramp test FTP",19:"Retest FTP + VMA",39:"IRONMAN"}.get(n)
    sd=SD.get(n)
    if n==19: sd=base2_retest()
    tpl={t[0]:t for t in TPL[ph]}
    want=set(tpl)-({"mA"} if n==39 else set())
    for lst,lab in ((ss,"s"),(sd,"sd")):
        if lst is None: continue
        ids=[x["id"] for x in lst]
        w2=want-({"frun"} if "frun" not in ids else set())
        assert set(ids)==w2 and len(ids)==len(set(ids)),(n,lab,sorted(w2-set(ids)),sorted(set(ids)-want))
    # règle : jamais de muscu (bas du corps) le même jour qu'une séance seuil / sweet spot vélo
    if n>=14:
        for lst in (ss,sd):
            dy=lambda x:x["p"].get("day",tpl[x["id"]][4])
            hard={dy(x) for x in (lst or []) if x["id"] in ("thr","ss") and not x["p"].get("cancel")}
            bad=[x["id"] for x in (lst or []) if x["id"] in ("mA","mB") and not x["p"].get("cancel") and dy(x) in hard]
            assert not bad,(n,"muscu le jour d'un seuil vélo",bad)
    # durée affichée ≥ contenu réel des séances à blocs (10' + blocs + récups + 10') ; l'app complète en Z2 si la durée est plus longue
    for lst in (ss,sd):
        for x in (lst or []):
            q=x["p"]
            if n>=12 and x["id"] in ("ss","thr","ef","im") and q.get("sets") and not q.get("test"):
                m=_re.search(r"(\d+)\s*×\s*(\d+)\s*['’]",q["sets"]);r=_re.search(r"(\d+)\s*['’]\s*(\d+)?",q.get("rec",""))
                if m:
                    rec=(int(r.group(1))+(int(r.group(2))/60 if r.group(2) else 0)) if r else 0
                    x["min"]=max(x["min"],round(20+int(m.group(1))*int(m.group(2))+(int(m.group(1))-1)*rec))
    disc={"velo":0,"course":0,"nat":0,"muscu":0}
    for s in ss: disc[tpl[s["id"]][2]]+=s["min"]/60
    w={"n":n,"start":str(st),"phase":ph,"deload":dl,"note":note,"test":test,"h":round(sum(disc.values()),1),"disc":{k:round(v,1) for k,v in disc.items()},"s":ss}
    if sd: w["sd"]=sd
    weeks.append(w)
blocks=[{"n":"Base 1","from":"2026-09-28","to":"2026-12-13","f":"FTP et endurance vélo · natation en entretien"},{"n":"Base 2","from":"2026-12-14","to":"2027-02-21","f":"Monter la FTP · volume sur les 3 sports"},{"n":"Build","from":"2027-02-22","to":"2027-04-25","f":"Allure IM · enchaînements · tenir 210 W"},{"n":"Spécifique","from":"2027-04-26","to":"2027-06-06","f":"Simulations · nutrition · eau libre"},{"n":"Affûtage","from":"2027-06-07","to":"2027-06-27","f":"Fraîcheur, rappels d'intensité"}]
for b in blocks: b["tpl"]=[{"id":t[0],"k":t[1],"d":t[2],"l":t[3],"day":t[4],"slot":t[5]} for t in TPL[b["n"]]]
plan={"version":3,"race":"2027-06-27","ftpTestDate":"2026-12-11","blocks":blocks,"weeks":weeks,
 "past":{"Base 1":{"from":"2026-09-28","plannedH":{"velo":32.0,"course":16.0,"nat":5.1,"muscu":10.9}}},
 "swim":{"1":["Technique","400 m souple · 8×50 m éducatifs · 6×100 m facile (4/10) r20\" · 200 m souple"],"2":["Fractionné modéré","400 m souple · 4×50 m · 5×300 m à 6/10 r20\" · 3×100 m vite · 200 m souple"],"3":["Endurance continue","400 m souple · bloc continu facile à 5/10 · 200 m souple"],"4":["Soutenu","400 m souple · 4×50 m · 8×100 m à 7–8/10 r15\" · 300 m pull-buoy + plaquettes · 200 m souple"]},
 "muscu":{"muscuA":["Développé couché","Tractions pronation","Rowing unilatéral haltère","Écarté poulie","Fentes bulgares","Leg curl","Superset biceps / triceps"],"muscuB":["Développé incliné","Tractions prise neutre","Face pull","Élévations latérales","Squat","Mollets","Superset curl marteau / dips"]},
 "rules":["Pas de séance qualité tôt le matin dans les 12 h après une séance du soir","Statut Nightly Recharge 1–2 au réveil → bloc intense supprimé","Sortie vallonnée : montées plafonnées à 225 W et 165 bpm","Natation au ressenti : 4/10 facile · 6/10 modéré · 7–8/10 soutenu","Jamais de muscu bas du corps le jour d'une séance seuil ou sweet spot vélo"]}
json.dump(plan,open('plan.json','w'),ensure_ascii=False,separators=(",",":"))
for w in weeks: print(w["n"],w["phase"],w["h"],[ (s["id"],s["p"].get("sets") or s["p"].get("blocks") or s["p"].get("var")) for s in w["s"] if s["id"] in("ss","thr","long","seuil")])
