/** The picture on top of a guide modal. */
const GuideCover = ({ src }: { src: string }) => (
  <img
    alt={''}
    height={269}
    src={src}
    style={{ display: 'block', height: 'auto', width: '100%' }}
    width={358}
  />
);

export default GuideCover;
