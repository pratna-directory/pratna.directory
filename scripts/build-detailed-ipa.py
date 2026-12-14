import json, os, re, hashlib, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
orig_path = os.path.join(ROOT, 'src', 'data', 'ipa-chart.json')
detailed_raw_path = os.path.join(ROOT, 'detailed_ipa.json')
out_path = os.path.join(ROOT, 'src', 'data', 'ipa-detailed.json')

with open(orig_path, encoding='utf-8') as f:
    orig = json.load(f)

with open(detailed_raw_path, encoding='utf-8') as f:
    detailed_raw = json.load(f)

# Symbol to original sound lookup
sym_to_orig = {s['symbol']: s for s in orig['sounds']}

# Check existing local audio files
audio_dir = os.path.join(ROOT, 'public', 'assets', 'audio', 'ipa')
local_files = set(os.listdir(audio_dir))

def get_wikimedia_url(filename):
    if not filename: return ''
    clean = filename.replace(' ', '_')
    md5 = hashlib.md5(clean.encode('utf-8')).hexdigest()
    encoded = urllib.parse.quote(clean)
    return f"https://upload.wikimedia.org/wikipedia/commons/{md5[0]}/{md5[0:2]}/{encoded}"

PHRASES = {
    'voiceless': 'অঘোষ', 'voiced': 'ঘোষ', 'bilabial': 'দ্বিওষ্ঠ্য', 'labiodental': 'দন্তৌষ্ঠ্য',
    'linguo-labial': 'জিহ্বা-ওষ্ঠ্য', 'linguolabial': 'জিহ্বা-ওষ্ঠ্য', 'dental': 'দন্ত্য',
    'alveolar': 'দন্তমূলীয়', 'postalveolar': 'পশ্চাদ্দন্তমূলীয়', 'post-alveolar': 'পশ্চাদ্দন্তমূলীয়',
    'retroflex': 'মূর্ধন্য', 'palatal': 'তালব্য', 'velar': 'কণ্ঠ্য', 'uvular': 'উপজিহ্বীয়',
    'pharyngeal': 'গলবিলীয়', 'epiglottal': 'অধিজিহ্বীয়', 'glottal': 'স্বরতন্ত্রীমূলীয়',
    'plosive': 'স্পর্শ', 'nasal': 'নাসিক্য', 'trill': 'কম্পিত', 'tap': 'তাড়িত', 'flap': 'তাড়িত',
    'fricative': 'ঘর্ষ', 'approximant': 'নৈকট্য', 'lateral': 'পার্শ্বিক', 'click': 'ক্লিক',
    'implosive': 'অন্তঃস্ফোট', 'ejective': 'বহিঃস্ফোট', 'affricate': 'ঘৃষ্ট',
    'sibilant': 'শিশ', 'non-sibilant': 'অ-শিশ',
    'close': 'সংবৃত', 'near-close': 'প্রায়-সংবৃত', 'close-mid': 'অর্ধ-সংবৃত',
    'open-mid': 'অর্ধ-বিবৃত', 'near-open': 'প্রায়-বিবৃত', 'open': 'বিবৃত',
    'front': 'সামনের', 'near-front': 'প্রায়-সামনের', 'back': 'পেছনের', 'near-back': 'প্রায়-পেছনের',
    'central': 'মাঝের', 'mid': 'মধ্য', 'mid-central': 'মধ্য-মাঝের',
    'unrounded': 'অগোল', 'rounded': 'গোল ঠোঁটের', 'vowel': 'স্বরধ্বনি',
    'stop': 'স্পর্শ', 'consonant': 'ব্যঞ্জনধ্বনি'
}

def translate_name(name):
    clean = re.sub(r'[\(\)\,\/]', ' ', name.lower())
    words = clean.split()
    translated = [PHRASES.get(w, w) for w in words]
    return ' '.join(translated)

def resolve_sound(symbol, name, filename):
    # If in original
    if symbol in sym_to_orig:
        s = sym_to_orig[symbol]
        return {
            'symbol': symbol,
            'name': s.get('name', name),
            'nameBn': s.get('nameBn', translate_name(name)),
            'audio': s.get('audio', get_wikimedia_url(filename)),
            'id': s.get('id', '')
        }
    
    # Check if local mp3 exists by name
    name_slug = name.replace(' ', '_').replace('-', '_')
    local_name = f"{name_slug}.mp3"
    if local_name in local_files:
        audio_url = f"/assets/audio/ipa/{local_name}"
    else:
        audio_url = get_wikimedia_url(filename)
    
    return {
        'symbol': symbol,
        'name': name,
        'nameBn': translate_name(name),
        'audio': audio_url,
        'id': name_slug
    }

# --- 1. Detailed Vowels (7 rows) ---
detailed_vowels_grid = [
    {
        'height': 'close',
        'labelBn': 'সংবৃত (Close)',
        'labelEn': 'Close',
        'front': [resolve_sound('i', 'Close front unrounded vowel', 'Close front unrounded vowel.ogg'),
                  resolve_sound('y', 'Close front rounded vowel', 'Close front rounded vowel.ogg')],
        'central': [resolve_sound('ɨ', 'Close central unrounded vowel', 'Close central unrounded vowel.ogg'),
                    resolve_sound('ʉ', 'Close central rounded vowel', 'Close central rounded vowel.ogg')],
        'back': [resolve_sound('ɯ', 'Close back unrounded vowel', 'Close back unrounded vowel.ogg'),
                 resolve_sound('u', 'Close back rounded vowel', 'Close back rounded vowel.ogg')]
    },
    {
        'height': 'near-close',
        'labelBn': 'প্রায়-সংবৃত (Near-close)',
        'labelEn': 'Near-close',
        'front': [resolve_sound('ɪ', 'Near-close near-front unrounded vowel', 'Near-close near-front unrounded vowel.ogg'),
                  resolve_sound('ʏ', 'Near-close near-front rounded vowel', 'Near-close near-front rounded vowel.ogg')],
        'central': [],
        'back': [resolve_sound('ʊ', 'Near-close near-back rounded vowel', 'Near-close near-back rounded vowel.ogg')]
    },
    {
        'height': 'close-mid',
        'labelBn': 'অর্ধ-সংবৃত (Close-mid)',
        'labelEn': 'Close-mid',
        'front': [resolve_sound('e', 'Close-mid front unrounded vowel', 'Close-mid front unrounded vowel.ogg'),
                  resolve_sound('ø', 'Close-mid front rounded vowel', 'Close-mid front rounded vowel.ogg')],
        'central': [resolve_sound('ɘ', 'Close-mid central unrounded vowel', 'Close-mid central unrounded vowel.ogg'),
                    resolve_sound('ɵ', 'Close-mid central rounded vowel', 'Close-mid central rounded vowel.ogg')],
        'back': [resolve_sound('ɤ', 'Close-mid back unrounded vowel', 'Close-mid back unrounded vowel.ogg'),
                 resolve_sound('o', 'Close-mid back rounded vowel', 'Close-mid back rounded vowel.ogg')]
    },
    {
        'height': 'mid',
        'labelBn': 'মধ্য (Mid)',
        'labelEn': 'Mid',
        'front': [resolve_sound('e̞', 'Mid front unrounded vowel', 'Mid front unrounded vowel.ogg'),
                  resolve_sound('ø̞', 'Mid front rounded vowel', 'Mid front rounded vowel (trimmed).ogg')],
        'central': [resolve_sound('ə', 'Mid-central vowel', 'Mid-central vowel.ogg')],
        'back': [resolve_sound('ɤ̞', 'Mid back unrounded vowel', 'ɤ̞ IPA sound.opus'),
                 resolve_sound('o̞', 'Mid back rounded vowel', 'Mid back rounded vowel.ogg')]
    },
    {
        'height': 'open-mid',
        'labelBn': 'অর্ধ-বিবৃত (Open-mid)',
        'labelEn': 'Open-mid',
        'front': [resolve_sound('ɛ', 'Open-mid front unrounded vowel', 'Open-mid front unrounded vowel.ogg'),
                  resolve_sound('œ', 'Open-mid front rounded vowel', 'Open-mid front rounded vowel (2).ogg')],
        'central': [resolve_sound('ɜ', 'Open-mid central unrounded vowel', 'Open-mid central unrounded vowel.ogg'),
                    resolve_sound('ɞ', 'Open-mid central rounded vowel', 'Open-mid central rounded vowel.ogg')],
        'back': [resolve_sound('ʌ', 'Open-mid back unrounded vowel', 'PR-open-mid back unrounded vowel2.ogg'),
                 resolve_sound('ɔ', 'Open-mid back rounded vowel', 'PR-open-mid back rounded vowel.ogg')]
    },
    {
        'height': 'near-open',
        'labelBn': 'প্রায়-বিবৃত (Near-open)',
        'labelEn': 'Near-open',
        'front': [resolve_sound('æ', 'Near-open front unrounded vowel', 'Near-open front unrounded vowel.ogg')],
        'central': [resolve_sound('ɐ', 'Near-open central unrounded vowel', 'Near-open central unrounded vowel.ogg')],
        'back': []
    },
    {
        'height': 'open',
        'labelBn': 'বিবৃত (Open)',
        'labelEn': 'Open',
        'front': [resolve_sound('a', 'Open front unrounded vowel', 'PR-open front unrounded vowel.ogg'),
                  resolve_sound('ɶ', 'Open front rounded vowel', 'Open front rounded vowel.ogg')],
        'central': [resolve_sound('ä', 'Open central unrounded vowel', 'Open central unrounded vowel.ogg')],
        'back': [resolve_sound('ɑ', 'Open back unrounded vowel', 'Open back unrounded vowel.ogg'),
                 resolve_sound('ɒ', 'Open back rounded vowel', 'PR-open back rounded vowel.ogg')]
    }
]

# --- 2. Detailed Pulmonic Consonants ---
detailed_places = [
    {'id': 'bilabial', 'bn': 'দ্বিওষ্ঠ্য', 'en': 'Bilabial'},
    {'id': 'labiodental', 'bn': 'দন্তৌষ্ঠ্য', 'en': 'Labiodental'},
    {'id': 'linguolabial', 'bn': 'জিহ্বা-ওষ্ঠ্য', 'en': 'Linguolabial'},
    {'id': 'dental', 'bn': 'দন্ত্য', 'en': 'Dental'},
    {'id': 'alveolar', 'bn': 'দন্তমূলীয়', 'en': 'Alveolar'},
    {'id': 'postalveolar', 'bn': 'পশ্চাদ্দন্তমূলীয়', 'en': 'Postalveolar'},
    {'id': 'retroflex', 'bn': 'মূর্ধন্য', 'en': 'Retroflex'},
    {'id': 'palatal', 'bn': 'তালব্য', 'en': 'Palatal'},
    {'id': 'velar', 'bn': 'কণ্ঠ্য', 'en': 'Velar'},
    {'id': 'uvular', 'bn': 'উপজিহ্বীয়', 'en': 'Uvular'},
    {'id': 'pharyngeal', 'bn': 'গলবিলীয়', 'en': 'Pharyngeal'},
    {'id': 'glottal', 'bn': 'স্বরতন্ত্রীমূলীয়', 'en': 'Glottal'},
]

# Process pulmonic rows from Wikipedia table
pulmonic_rows = []
raw_pulmonic = detailed_raw['pulmonic'][2:] # skip headers

for r in raw_pulmonic:
    manner_raw = r[0]['text'].strip()
    manner_bn = translate_name(manner_raw)
    
    # Process sound cells
    cells = []
    for c in r[1:]:
        col_sounds = []
        for s in c.get('sounds', []):
            resolved = resolve_sound(s['symbol'], s['name'], s['file'])
            col_sounds.append(resolved)
        cells.append({
            'colspan': c.get('colspan', 1),
            'sounds': col_sounds,
            'empty': len(col_sounds) == 0 and not c.get('sounds')
        })
    
    pulmonic_rows.append({
        'manner': manner_raw,
        'mannerBn': manner_bn,
        'cells': cells
    })

# --- 3. Co-articulated Consonants ---
coarticulated = []
for r in detailed_raw['coarticulated']:
    manner = r[0]['text']
    sounds = []
    for c in r[1:]:
        for s in c.get('sounds', []):
            sounds.append(resolve_sound(s['symbol'], s['name'], s['file']))
    if sounds:
        coarticulated.append({
            'manner': manner,
            'mannerBn': translate_name(manner),
            'sounds': sounds
        })

# --- 4. Detailed Non-Pulmonic ---
nonpulmonic = []
for r in detailed_raw['nonpulmonic']:
    title = r[0]['text']
    sounds = []
    for c in r[1:]:
        for s in c.get('sounds', []):
            sounds.append(resolve_sound(s['symbol'], s['name'], s['file']))
    if sounds:
        nonpulmonic.append({
            'category': title,
            'categoryBn': translate_name(title),
            'sounds': sounds
        })

out_data = {
    'vowelsGrid': detailed_vowels_grid,
    'pulmonicPlaces': detailed_places,
    'pulmonicRows': pulmonic_rows,
    'coarticulated': coarticulated,
    'nonpulmonic': nonpulmonic
}

with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(out_data, f, ensure_ascii=False, indent=2)

print('Successfully generated src/data/ipa-detailed.json')
