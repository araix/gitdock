import React from 'react';
import Sidebar from './components/Sidebar';
import RepoPanel from './components/RepoPanel';
import AccountsModal from './components/AccountsModal';
import CommandPalette from './components/CommandPalette';

function App() {
  return (
    <div className="h-screen bg-zinc-950 text-white flex">
      <Sidebar />
      <RepoPanel />
      <AccountsModal />
      <CommandPalette />
    </div>
  );
}

export default App;