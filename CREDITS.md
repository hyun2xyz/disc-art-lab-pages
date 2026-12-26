# Disc Art Lab for the web

이 배포본은 디스크 기록면을 위한 브라우저 도구입니다. 사진과 완성본은 사용자 기기에서 처리합니다. GitHub Pages에 게시한 정적 파일을 제외하고 로컬 앱, 타인 작업물, 원본 사진이나 개인 설정은 포함하지 않습니다.

## 사용 범위

- 표준 120 mm 단층 Verbatim DVD-R AZO 43523 또는 CD-RW 43480. 화면은 조명에 따른 반사광의 예시입니다.
- WebGL 3D 미리보기의 뒷면과 반사는 시각화입니다. 실제 재질·회절 또는 컬러 기록을 예측하지 않습니다. [Illustrator 템플릿](Disc-Art-Lab-120mm.ai)과 [사용 규격](Disc-Art-Lab-Guide.txt)은 120 mm 아트보드 기준입니다.
- DVD의 흑백 기록 데이터는 2,297,888 × 2,048 바이트입니다. 파일 보관용 ISO9660 볼륨이 아닙니다. 마운트가 되지 않아도 파일을 다시 포맷하지 마세요.
- CD의 그래픽 데이터는 359,697 × 2,352 바이트에 44바이트 WAV 헤더를 더합니다. macOS의 기본 150섹터 간격을 고려합니다. CD와 WAV를 재생하지 마세요.
- Mac 도우미는 선택 항목입니다. Apple 스크립트 편집기에서 직접 확인하고 실행할 수 있는 원문입니다. 한 대의 ODD에서 빈 디스크의 종류, 용량, 이미지의 규격과 복사 결과를 대조합니다. 마지막에 포장 품번과 기록 여부를 확인합니다. 미디어를 지우지 않습니다.
- 물리적인 디스크 기록은 사용하는 ODD, 운영체제, 디스크의 생산 로트에 따라 결과가 달라집니다. 특정 장치에서의 성공을 보장하지 않습니다.

## Source and license

The web dashboard, encoder and companion script are provided under GPL-3.0-or-later. See LICENSE.txt. The source package is available alongside this file as disc-art-web-source.zip. There is no build step or external JavaScript dependency. Serve the extracted directory on localhost or an HTTPS static host with an ES module MIME type for .mjs files.

The JavaScript encoder adapts the CD interleave schedule, DVD payload mapping, binary palettes, measured geometry and media presets of [Disc Image Studio v1.8.0](https://github.com/JiaFeiMiao-K-Cat/DiscImageStudio/tree/v1.8.0), by JiaFeiMiao-K-Cat and contributors, GPL-3.0-or-later. CD interleaving is based on [CDImage](https://github.com/arduinocelentano/cdimage) by arduinocelentano, GPL-3.0. These upstream authors have not endorsed this release.

Changes for Disc Art Lab: browser-native, fixed-media monochrome renderer with integrated spiral lookup, per-sector interpolation and chunked output. Includes a standalone canvas editor, size checks and an optional Mac recording script. Output may differ from desktop engines at pixel edges. No upstream executables or device drivers are bundled.
