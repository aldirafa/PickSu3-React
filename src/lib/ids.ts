/** ID dari URL; nilai aneh menjadi 0 yang tidak pernah cocok dengan baris mana pun. */
export const toId = (value: string | null | undefined) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id < 2 ** 31 ? id : 0;
};
