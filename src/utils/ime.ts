// 日本語入力(IME)で変換を確定するための Enter / 取り消すための Esc を、
// 「保存」「閉じる」などの操作として拾わないための判定。
// Safari は確定の Enter で compositionend の後に keydown を送り、isComposing が false に
// なることがあるため、keyCode 229(IME処理中)も見る。
type KeyEventLike = {
  isComposing?: boolean;
  keyCode?: number;
  nativeEvent?: { isComposing?: boolean; keyCode?: number };
};

export function isImeComposing(e: KeyEventLike): boolean {
  return Boolean(
    e.isComposing || e.nativeEvent?.isComposing || e.keyCode === 229 || e.nativeEvent?.keyCode === 229,
  );
}
