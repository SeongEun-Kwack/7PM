// 안드로이드 앱 아이콘 생성: design/characters/honor_bust.svg → android/.../mipmap-*
// 사용: npm run app:icons (그림을 바꿨을 때만). 결과 PNG 는 저장소에 넣는다.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const res = `${root}android/app/src/main/res`;
const BG = '#5B1230'; // values/ic_launcher_background.xml 과 같은 값
const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const source = await readFile(`${root}design/characters/honor_bust.svg`, 'utf8');
/** 원본 그림에서 [x, y, 한 변] 만큼을 px 크기 정사각형으로 굽는다 */
const bake = (box, px) => sharp(Buffer.from(source.replace(/viewBox="[^"]*" width="\d+" height="\d+"/,
  `viewBox="${box[0]} ${box[1]} ${box[2]} ${box[2]}" width="${px}" height="${px}"`))).png().toBuffer();

// 적응형 아이콘은 108dp 중 가운데 72dp 만 보인다. 두 상자의 보이는 영역은 같다
const VISIBLE = [30, 14, 330], FULL = [30 - 82.5, 14 - 82.5, 495];

for (const [name, k] of Object.entries(DENSITY)) {
  const dir = `${res}/mipmap-${name}`;
  await writeFile(`${dir}/ic_launcher_foreground.png`, await bake(FULL, 108 * k));
  const px = 48 * k, art = await bake(VISIBLE, px);
  for (const [file, r] of [['ic_launcher', px * 0.2], ['ic_launcher_round', px / 2]]) {
    const mask = Buffer.from(`<svg width="${px}" height="${px}"><rect width="${px}" height="${px}" rx="${r}"/></svg>`);
    const flat = await sharp(art).flatten({ background: BG }).png().toBuffer();
    await sharp(flat).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toFile(`${dir}/${file}.png`);
  }
}
console.log('앱 아이콘 생성 완료');
