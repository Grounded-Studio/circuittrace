# all translatable pieces (innerHTML of blocks without block children) of the pages without Dutch
import re,glob,os,json,sys
from html.parser import HTMLParser
os.chdir("C:/circuittrace")
INL={"a","b","strong","em","i","code","span","br","small","sup","sub","kbd","mark","time","u","abbr"}
VOID={"br","img","meta","link","input","hr","source","path","circle","rect"}
def segs(h):
    """[(start,end)] of innerHTML pieces: largest elements whose descendants are all inline and that hold text"""
    out=[];st=[]
    for m in re.finditer(r'<!--.*?-->|<(script|style|svg|noscript|iframe|canvas)\b.*?</\1>|<(/?)([a-zA-Z][\w-]*)((?:"[^"]*"|\'[^\']*\'|[^>"\'])*?)(/?)>',h,re.S):
        t=(m.group(3) or m.group(1) or "").lower()
        if not t: continue
        if m.group(1) or t in VOID or m.group(5):
            if t=="br": continue
            for x in st: x[2]=False   # has a non-inline child
            continue
        if not m.group(2):
            if t not in INL:
                for x in st: x[2]=False
            st.append([t,m.end(),True,[]])
        else:
            while st and st[-1][0]!=t: st.pop()
            if not st: continue
            x=st.pop()
            body=h[x[1]:m.start()]
            if x[2] and re.search(r"[A-Za-z]{2}",re.sub(r"<[^>]+>|&\w+;","",body)): out.append((x[1],m.start()))
    # keep outermost only
    out.sort(key=lambda a:(a[0],-a[1])); r=[]
    for a in out:
        if r and a[1]<=r[-1][1]: continue
        r.append(a)
    return r
norm=lambda s:re.sub(r"\s+"," ",s).strip()
if __name__=="__main__":
    skip=("nl","de")
    seen={};pages={}
    for f in sorted(glob.glob("**/*.html",recursive=True)):
        f=f.replace("\\","/")
        if f[:2] in skip and f[2]=="/": continue
        h=open(f,encoding="utf8").read()
        if 'hreflang="nl" href="https' in h or f in("404.html","friend/index.html"): continue
        b=re.sub(r"<!-- xp:start.*?xp:end -->","",h,flags=re.S); b=b[b.find("<body"):]
        L=[norm(b[i:j]) for i,j in segs(b)]
        new=[x for x in L if x not in seen]
        for x in L: seen.setdefault(x,0); seen[x]+=1
        pages[f]=new
        print(f,len(L),len(new),sum(len(re.sub("<[^>]+>","",x).split()) for x in new))
    json.dump(pages,open(os.path.dirname(os.path.abspath(__file__))+"/ct_segs.json","w",encoding="utf8"),ensure_ascii=False,indent=0)
