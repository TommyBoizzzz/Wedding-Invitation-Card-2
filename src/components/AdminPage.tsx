import React, { useState } from 'react';
import { AdminGuestListModal } from './AdminGuestListModal';
import { InviteLinkGeneratorModal } from './InviteLinkGeneratorModal';

export const AdminPage: React.FC = () => {
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteGuestName, setInviteGuestName] = useState('');
  const [inviteGuestId, setInviteGuestId] = useState<number | undefined>();

  return (
    <>
      <AdminGuestListModal
        isOpen
        pageMode
        onClose={() => window.location.assign('/')}
        onOpenInviteGenerator={(guestName, guestId) => {
          setInviteGuestName(guestName ?? '');
          setInviteGuestId(guestId);
          setIsInviteModalOpen(true);
        }}
      />
      <InviteLinkGeneratorModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        initialName={inviteGuestName}
        guestId={inviteGuestId}
      />
    </>
  );
};
