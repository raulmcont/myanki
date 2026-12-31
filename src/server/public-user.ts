export function publicUser<T extends { uuid: string }>({ uuid, ...fields }: T) {
  return { ...fields, id: uuid };
}
