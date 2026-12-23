# 標題襯線字

`public/fonts/noto-serif-tc-headings.woff2` 是 Noto Serif TC Medium 的子集，只含標題會用到的字，授權為 SIL OFL 1.1（見 `public/fonts/OFL.txt`）。
來源：https://github.com/notofonts/noto-cjk （`Serif/SubsetOTF/TC/NotoSerifTC-Medium.otf`）

改了用 `font-serif` 的標題，就要把新字加進 `glyphs.txt` 再重做，否則新字會退回系統字型：

```bash
uvx --from 'fonttools[woff]' pyftsubset NotoSerifTC-Medium.otf \
  --text-file=docs/fonts/glyphs.txt --unicodes=U+0020-007E \
  --flavor=woff2 --layout-features='kern,palt' \
  --output-file=public/fonts/noto-serif-tc-headings.woff2
```
