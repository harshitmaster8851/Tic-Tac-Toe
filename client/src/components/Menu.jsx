import React, { useState } from 'react';
import { FaHandshake, FaRobot } from 'react-icons/fa';
import { MdPhoneIphone } from 'react-icons/md';

const Menu = ({ onStartGame, onJoinGame }) => {
    const [roomInput, setRoomInput] = useState('');
    const [menuState, setMenuState] = useState('main');

    const renderMainMenu = () => (
        <div className="flex flex-col gap-4 w-full max-w-xs">
            <button
                onClick={() => setMenuState('ai')}
                className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-4 rounded-xl shadow-lg transition-transform hover:scale-105 flex items-center justify-center gap-3"
            >
                <FaRobot className="text-xl" /> Play vs AI
            </button>
            <button
                onClick={() => setMenuState('friends')}
                className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-4 rounded-xl shadow-lg transition-transform hover:scale-105 flex items-center justify-center gap-3"
            >
                <FaHandshake className="text-xl" /> Play with Friends
            </button>
            <button
                onClick={() => onStartGame('local')}
                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-4 rounded-xl shadow-lg transition-transform hover:scale-105 flex items-center justify-center gap-3"
            >
                <MdPhoneIphone className="text-xl" /> Pass and Play
            </button>
        </div>
    );

    const renderFriendsMenu = () => (
        <div className="flex flex-col gap-4 w-full max-w-sm bg-gray-800 p-6 rounded-xl border border-gray-700">
            <h3 className="text-xl font-bold text-gray-300 mb-2">Play with Friends</h3>

            <button
                onClick={() => onStartGame('online-create')}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg mb-2 transition-colors"
            >
                Create Private Room
            </button>

            <div className="flex gap-2">
                <input
                    type="text"
                    placeholder="Room code"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value)}
                    aria-label="Room code"
                    maxLength={6}
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="min-w-0 flex-1 uppercase px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
                />
                <button
                    onClick={() => onJoinGame(roomInput.trim())}
                    disabled={!/^[a-z0-9]{6}$/i.test(roomInput.trim())}
                    className="bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2 px-6 rounded-lg transition-colors"
                >
                    Join
                </button>
            </div>

            <button
                onClick={() => setMenuState('main')}
                className="mt-4 text-gray-400 hover:text-white underline transition-colors"
            >
                Back to Menu
            </button>
        </div>
    );

    const renderAiMenu = () => (
        <div className="flex flex-col gap-4 w-full max-w-sm bg-gray-800 p-6 rounded-xl border border-gray-700">
            <h3 className="text-xl font-bold text-gray-300 mb-2">Select Difficulty</h3>

            <button
                onClick={() => onStartGame('ai', 'easy')}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-4 rounded-xl shadow-lg transition-transform hover:scale-105"
            >
                Easy
            </button>

            <button
                onClick={() => onStartGame('ai', 'hard')}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 rounded-xl shadow-lg transition-transform hover:scale-105"
            >
                Hard
            </button>

            <button
                onClick={() => setMenuState('main')}
                className="mt-4 text-gray-400 hover:text-white underline transition-colors"
            >
                Back to Menu
            </button>
        </div>
    );

    return (
        <div className="flex flex-col gap-4 text-center items-center w-full">
            <img src={import.meta.env.BASE_URL + 'game.svg'} width="84" height="84" alt="" className="drop-shadow-lg" />
            <h1 className="text-5xl sm:text-6xl tracking-tight font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-purple-300 to-pink-300 mb-5 drop-shadow-lg">
                Tic-Tac-Toe
            </h1>

            {menuState === 'main' && renderMainMenu()}
            {menuState === 'friends' && renderFriendsMenu()}
            {menuState === 'ai' && renderAiMenu()}
        </div>
    );
};

export default Menu;
