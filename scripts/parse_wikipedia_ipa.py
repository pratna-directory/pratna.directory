import json, re
from bs4 import BeautifulSoup

# --- 1. Vowels ---
soup_v = BeautifulSoup(open('IPA_vowel_chart_with_audio.html', encoding='utf-8'), 'html.parser')
t_v = soup_v.find('table', class_='IPA-vowels-audio')

vowel_cells = []
for div in t_v.find_all('div', class_='IPA-audiocell'):
    sym_a = div.find('div', class_='IPA-audiocell-symbol').find('a')
    symbol = sym_a.get_text(strip=True) if sym_a else ''
    title = sym_a.get('title', '') if sym_a else ''
    phonos = div.find('span', class_='ext-phonos')
    file = ''
    if phonos and phonos.get('data-mw'):
        try:
            data = json.loads(phonos['data-mw'])
            file = data.get('attrs', {}).get('file', '')
        except:
            pass
    
    # get coordinates from parent div or style
    parent = div.parent
    style = parent.get('style', '') if parent else ''
    vowel_cells.append({
        'symbol': symbol,
        'name': title,
        'file': file,
        'style': style
    })

print(f'Detailed vowels parsed: {len(vowel_cells)}')
for v in vowel_cells[:5]:
    print(v)

# --- 2. Consonants ---
soup_c = BeautifulSoup(open('IPA_consonant_chart_with_audio.html', encoding='utf-8'), 'html.parser')

def parse_table(table):
    grid = []
    if not table: return grid
    for tr in table.find_all('tr'):
        row = []
        for cell in tr.find_all(['th', 'td']):
            tag = cell.name
            colspan = int(cell.get('colspan', 1))
            rowspan = int(cell.get('rowspan', 1))
            cls = cell.get('class', [])
            
            # Check for audiocells
            audiocells = cell.find_all('div', class_='IPA-audiocell')
            sounds = []
            for ac in audiocells:
                a_sym = ac.find('div', class_='IPA-audiocell-symbol')
                sym_el = a_sym.find('a') if a_sym else None
                sym = sym_el.get_text(strip=True) if sym_el else ''
                title = sym_el.get('title', '') if sym_el else ''
                phonos = ac.find('span', class_='ext-phonos')
                file = ''
                if phonos and phonos.get('data-mw'):
                    try:
                        data = json.loads(phonos['data-mw'])
                        file = data.get('attrs', {}).get('file', '')
                    except:
                        pass
                if sym:
                    sounds.append({'symbol': sym, 'name': title, 'file': file})
            
            text = cell.get_text(' ', strip=True)
            row.append({
                'tag': tag,
                'colspan': colspan,
                'rowspan': rowspan,
                'class': cls,
                'text': text,
                'sounds': sounds
            })
        grid.append(row)
    return grid

pulmonic_table = soup_c.find('table', class_='IPA-pulmonic-main')
coarticulated_table = soup_c.find_all('table', class_='wikitable')[1] if len(soup_c.find_all('table', class_='wikitable')) > 1 else None
nonpulmonic_table = soup_c.find_all('table', class_='wikitable')[2] if len(soup_c.find_all('table', class_='wikitable')) > 2 else None

detailed_pulmonic = parse_table(pulmonic_table)
detailed_coarticulated = parse_table(coarticulated_table)
detailed_nonpulmonic = parse_table(nonpulmonic_table)

print(f'Pulmonic rows: {len(detailed_pulmonic)}')
print(f'Coarticulated rows: {len(detailed_coarticulated)}')
print(f'Nonpulmonic rows: {len(detailed_nonpulmonic)}')

out = {
    'vowels': vowel_cells,
    'pulmonic': detailed_pulmonic,
    'coarticulated': detailed_coarticulated,
    'nonpulmonic': detailed_nonpulmonic
}
with open('detailed_ipa.json', 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

print('Saved detailed_ipa.json')
