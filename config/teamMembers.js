/** Default CLIFF team (max 3). Photo paths are served from /uploads/team. */

const TEAM_MEMBER_SEED = [
  {
    name: 'Ritesh Bhaskaran',
    role: 'Founder & Festival Director',
    bio: 'A writer, producer & director, Ritesh Bhaskaran has been in the film industry since 2013. He has directed short films, corporate films as well as vertical micro-dramas. His latest short film Chashma (Spectacles) has won multiple awards and chosen as an ‘Official Selection’ in several film festivals in India and abroad.',
    photoFile: 'ritesh-bhaskaran.png',
    sortOrder: 1,
  },
  {
    name: 'Meet Kasta',
    role: 'Founding Chief Technology Officer',
    bio: 'Leading the technological infrastructure for CLIFF 2026.',
    photoFile: 'meet-kasta.png',
    sortOrder: 2,
  },
  {
    name: 'Rounak Phadnis',
    role: 'Founding Programming Head',
    bio: 'A Film Editor, with over 15 years in Hindi Film Industry, his journey has involved collaborations on a wide spectrum of feature films and a docuseries, where he has contributed significantly to both, the technical and creative aspects of storytelling.',
    photoFile: 'rounak-phadnis.png',
    sortOrder: 3,
  },
];

const MAX_TEAM_MEMBERS = 3;

function serializeTeamMember(doc) {
  if (!doc) return doc;
  const { withPublicId } = require('../utils/ids');
  const plain = withPublicId(doc);
  if (plain && Object.prototype.hasOwnProperty.call(plain, 'objectPosition')) {
    delete plain.objectPosition;
  }
  return plain;
}

module.exports = {
  TEAM_MEMBER_SEED,
  MAX_TEAM_MEMBERS,
  serializeTeamMember,
};
