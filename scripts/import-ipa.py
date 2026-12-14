"""Import IPAChart.com's chart data and unmodified recordings; no third-party executable code is retained."""
import json,re,sys,urllib.request,concurrent.futures
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'artifacts/fontcheck'))
from bs4 import BeautifulSoup
html=(ROOT/'artifacts/sources/ipachart.html').read_text(encoding='utf-8-sig')
soup=BeautifulSoup(html,'html.parser')
sounds={}
def entry(el):
    match=re.search(r"ipa\('([^']+)'",el.get('onclick',''))
    if not match:return None
    ident=match[1]
    symbol=el.select_one('.IPA')
    symbol=symbol.get_text(strip=True) if symbol else el.get_text(strip=True)
    sounds[ident]={'id':ident,'symbol':symbol,'name':ident.replace('_',' '),'audio':f'/assets/audio/ipa/{ident}.mp3','source':f'https://www.ipachart.com/mp3/{ident}.mp3','provenance':'https://commons.wikimedia.org/wiki/General_phonetics'}
    return ident
vowels=[]
for div in soup.select('.vowels .v'):
    vowels.append({'position':next(c for c in div['class'] if c!='v'),'sounds':[entry(el) for el in div.select('[onclick]')]})
rows=[]
for row in soup.select('table.at tr')[1:]:
    cells=[]
    for el in row.find_all('td',recursive=False):
        cells.append({'span':int(el.get('colspan',1)),'impossible':'impossible' in el.get('class',[]),'sound':entry(el)})
    rows.append({'name':row.th.get_text(' ',strip=True),'cells':cells})
non=[]
for row in soup.select('table.ct tr')[1:]:non.append([entry(el) for el in row.find_all('td',recursive=False)])
other=[entry(el) for el in soup.select('.twin1 [onclick]')]
affricates=[entry(el) for el in soup.select('.twin2 [onclick]')]
data={'source':'https://www.ipachart.com/','vowels':vowels,'pulmonic':rows,'nonpulmonic':non,'other':other,'affricates':affricates,'sounds':list(sounds.values())}
(ROOT/'config/ipa-chart.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
directory=ROOT/'public/assets/audio/ipa';directory.mkdir(parents=True,exist_ok=True)
def download(sound):
    path=directory/(sound['id']+'.mp3')
    if path.exists() and path.stat().st_size>100:return sound['id']
    req=urllib.request.Request(sound['source'],headers={'User-Agent':'Nisaba-asset-import/1.0 (educational IPA reference)'})
    with urllib.request.urlopen(req,timeout=35) as response:payload=response.read()
    if len(payload)<100 or payload[:20].lower().find(b'<html')>=0:raise ValueError(sound['id'])
    path.write_bytes(payload);return sound['id']
failures=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    jobs={pool.submit(download,sound):sound for sound in sounds.values()}
    for job in concurrent.futures.as_completed(jobs):
        try:job.result()
        except Exception as exc:failures.append((jobs[job]['id'],str(exc)))
manifest={'source':data['source'],'authors':['Peter Isotalo','Denelson83','UCLA Phonetics Lab Archive 2003','Halibutt','Pmx','Octane'],'licenseNotice':'Audio retains its original free/copyleft license. No changes. Consult the linked Commons file for the individual author and license; the source site lists these authors collectively.','recordings':data['sounds']}
(ROOT/'public/assets/audio/ipa/manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Imported {len(sounds)} sounds; {len(vowels)} vowel positions; {len(rows)} pulmonic rows; failures: {failures}')
if failures:raise SystemExit(1)
