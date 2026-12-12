/**
 * zkali-brand 对外契约：提供 ZkaliCode 极简一笔画几何六边 < Z > 矢量标志。
 */
export type ZkaliBrandId = string & { readonly __brand: "ZkaliBrandId" };

export interface ZkaliBrandContract {
  readonly markName: "ZkaliCode";
}
