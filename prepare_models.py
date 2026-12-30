"""Acquire public pretrained assets. User datasets are provisioned separately."""
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha256
from huggingface_hub import hf_hub_download

data=Path(__file__).resolve().parent/'data'
data.mkdir(exist_ok=True)
task=data/'face_landmarker.task'
if not task.exists():
    url='https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
    with urlopen(url,timeout=90) as response:
        blob=response.read()
    if sha256(blob).hexdigest()!='64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff':
        raise ValueError('Unexpected Face Landmarker bundle. Check model version.')
    task.write_bytes(blob)
for name in ['config.json','model.safetensors']:
    folder=data/'dinov2-base'
    if not (folder/name).exists():
        hf_hub_download('facebook/dinov2-base',name,local_dir=folder)
if not (data/'open_clip_model.safetensors').exists():
    hf_hub_download('laion/CLIP-ViT-B-16-laion2B-s34B-b88K',
                    'open_clip_model.safetensors',local_dir=data)
print('Model files ready')
