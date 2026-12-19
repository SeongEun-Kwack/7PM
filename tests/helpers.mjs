// 테스트 공용: cards.json 로드 + Run 생성/손패 주입 도우미
import { readFileSync } from 'node:fs';
export const CARDS = JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url), 'utf8'));
