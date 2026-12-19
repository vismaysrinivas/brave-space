import base64,gzip,json,shutil
from pathlib import Path
src=Path('web');dist=Path('dist')
if dist.exists():shutil.rmtree(dist)
(dist/'server').mkdir(parents=True);(dist/'.openai'/'drizzle').mkdir(parents=True)
assets={str(p.relative_to(src)):base64.b64encode(p.read_bytes() if p.suffix=='.bin' else gzip.compress(p.read_bytes(),mtime=0)).decode() for p in src.rglob('*') if p.is_file()}
import re,subprocess
source=(src/'index.html').read_text()
literal=re.search(r'const policyDated=([\s\S]+?);\nconst policyLabels=([^\n]+);',source)
if not literal:raise ValueError('Missing policy references')
notes=subprocess.check_output(['node','-e','console.log(JSON.stringify({dated:('+literal[1]+'),labels:('+literal[2]+')}))'],text=True)
config=json.loads(Path('config/policy-ai.json').read_text())
assert config['enabledByDefault'] is False and config['model']=='gpt-5' and 1<=config['requestsPerHour']<=60
(dist/'server'/'index.js').write_text('const POLICY_AI='+json.dumps(config)+';\nconst POLICY_NOTES='+notes.strip()+';\nconst ASSETS='+json.dumps(assets,separators=(',',':'))+';\n'+Path('worker/index.js').read_text())
shutil.copy('.openai/hosting.json',dist/'.openai/hosting.json')
for p in Path('drizzle').glob('*.sql'):shutil.copy(p,dist/'.openai'/'drizzle'/p.name)
