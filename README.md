# SelfiePreference v3

노트북 웹캠으로 촬영한 사진에서 왼얼사·오얼사와 촬영 각도를 추천하는 로컬 웹 앱입니다. 한 사람이 한 탭에서 사용합니다. 추천은 이번 촬영에서 얻은 후보에 대한 상대 비교이며 절대적인 외모 평가나 선호도 보장을 뜻하지 않습니다.

## Windows에서 시작하기

64비트 Python 3.12와 웹캠, Edge 또는 Chrome을 준비하세요. 이 폴더에서 PowerShell을 열고 아래 명령을 순서대로 실행합니다. 처음 설치할 때는 인터넷과 수 GB의 여유 공간이 필요합니다. CPU로 실행할 수 있습니다.

~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe prepare_models.py
.\SelfiePreference_v3.cmd
~~~

이후에는 **SelfiePreference_v3.cmd**를 더블클릭하면 됩니다. 실행 창은 사용 중 열어 두세요. 브라우저가 열리지 않으면 창에 표시된 127.0.0.1 주소에 같은 컴퓨터로 접속하세요. 종료할 때 탭과 실행 창을 모두 닫습니다.

공개 모델 준비 단계에서 [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), [DINOv2-base](https://huggingface.co/facebook/dinov2-base), [OpenCLIP ViT-B/16](https://huggingface.co/laion/CLIP-ViT-B-16-laion2B-s34B-b88K)을 data 폴더에 받습니다. 다운로드가 중단되면 준비 명령을 다시 실행하세요. 각 모델의 이용 조건을 확인하세요. 팀원의 저장소나 훈련 데이터, Qwen 실행 환경은 필요하지 않습니다.

## 사용법

1. 웹캠을 눈높이에 고정하고 카메라 권한을 허용합니다. 브라우저 미리보기는 거울처럼 보입니다. 별도 카메라 프로그램의 좌우 반전은 꺼 주세요.
2. 정면부터 안내를 따라 고개를 천천히 돌립니다. 좌우 40°까지 5° 간격으로 17개 구간에서 각 3장씩 수집합니다. 목표 각도와 선명도를 고려해 한 장씩 선택합니다.
3. 선호 사진과 평소 선호하는 방향은 선택 사항입니다. 결과에서 AI 추천과 취향을 반영한 추천을 따로 확인합니다. 취향 변경은 재촬영 없이 가능합니다.

## 추천 원리

- **좌우 판정** — BlazeFace로 자른 사진의 DINOv2 특징을 A-Q와 A가 공유합니다. 기본 모델 A-Q는 A에 Qwen 비교 평가 데이터를 추가 학습한 모델입니다. A는 비교용입니다. 같은 각도에서 왼얼사 점수에서 오얼사 점수를 뺀 값 8개의 중앙값이 +0.05 이상이면 왼얼사, −0.05 이하이면 오얼사입니다.
- **AI 각도 추천** — 얼굴 랜드마크로 정렬한 사진을 OpenCLIP 기반 C로 비교합니다. 결정된 쪽에서 최고점을 고르며, 좌우가 비슷하면 정면과 양쪽을 모두 봅니다. 반복 촬영 시 사진이나 자세에 따라 결과가 달라질 수 있습니다.
- **개인화** — AI 최고점에서 0.05점 이내인 후보만 고려합니다. 이 값은 초기 설정입니다. 좌우 판정이 비슷할 때만 선호 방향에 1점을 부여합니다. 선택 사진과 같은 각도에는 1점, 바로 옆 5°에는 0.5점을 부여합니다. 적용 가능한 항목의 평균에 0.05와 설정 강도(0~1)를 곱한 보너스를 C 점수에 더합니다. 동점이면 원점수가 높은 쪽을 우선합니다. 0%이거나 선택이 없으면 AI 추천을 유지합니다.

## 구성과 개인정보

- src/capture.py에서 촬영·전처리, src/v3_engine.py에서 모델 추론과 저장, src/recommendation.py에서 추천, src/v3_server.py에서 로컬 서버를 담당합니다. web_v3에는 화면 파일이 있습니다.
- weights에는 A, AQ, C의 추론용 계수만 포함합니다. 학습 데이터와 실험 기록은 포함하지 않습니다.
- 사진은 로컬에서 처리합니다. 저장 버튼을 누르면 SelfieV3_날짜_시각 폴더에 대표 사진 17쌍과 scores.csv, summary.csv가 생성됩니다. C 점수가 비어 있는 사진은 각도 판정에 쓰이지 않았습니다. 저장 폴더에는 개인 사진이 있으므로 공유하지 마세요.
- 추천 규칙 검사는 아래 명령으로 실행합니다.

~~~powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests
~~~
