# 마인크래프트 테마 텍스처

Mojang의 공개 Bedrock 샘플 저장소에서 다음 버전을 고정해 가져왔습니다.

- 원본: https://github.com/Mojang/bedrock-samples
- 커밋: `8f675ac1018d3c170a8cc1027421275c7867ad2b`
- 블록 경로: `resource_pack/textures/blocks/`
- 버튼 경로: `resource_pack/textures/ui/`
- 원본 고지: [LICENSE.md](LICENSE.md), https://www.minecraft.net/en-us/eula
- 저작권: (c) Mojang AB. All rights reserved.

`dirt.png`, `stone.png`, `cobblestone.png`, `grass_side_carried.png`,
`grass_carried.png`는 16×16 원본입니다. CSS에서 64×64 또는 80×80으로
정수 배율 확대하고 반복하며 `image-rendering:pixelated`로 표시합니다.

`classic-button.png`, `classic-button-hover.png`, `classic-button-pressed.png`는
5×5 원본입니다. `border-image`의 9분할 확대를 사용해 버튼 너비가 달라도
모서리와 경계가 늘어나지 않게 합니다. 눌림 상태는 `:active`로 처리하고
놓으면 즉시 복원합니다. 별도 타이머와 테마 전용 JavaScript는 없습니다.

`src/styles/themes/minecraft.css`가 원본 파일을 상대 경로로 참조하고,
`lib/style-assets.js`가 빌드 시 Base64로 포함합니다. 실행 시 다운로드하지
않습니다. 출처 고지는 CSS 주석을 통해 배포 HTML에도 포함됩니다.

원본 파일은 변형하지 않았습니다. 자체 CSS 구성과 한국어 픽셀 글꼴은
프로젝트에서 별도로 적용합니다. 글꼴 고지는 `../fonts/LICENSE.txt`입니다.
