// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IERC20.sol";
import "./utils/SafeERC20.sol";
import "./utils/Ownable.sol";
import "./utils/ReentrancyGuard.sol";

/**
 * @title Lottery
 * @notice Premium USDC-based lottery smart contract.
 *         - Ticket purchases paid in USDC (ERC-20)
 *         - Owner-controlled rounds
 *         - Secure prize distribution via claim
 *         - Reentrancy protection
 *         - Full event surface for frontend indexing
 *
 * Randomness (IMPORTANT):
 *   The owner supplies a high-entropy off-chain seed which is mixed with
 *   block.prevrandao, block.timestamp, round and ticket count.
 *   This is acceptable for testnets / demos. For production mainnet use
 *   Chainlink VRF (or equivalent verifiable randomness) — do not rely
 *   solely on block variables or a single operator-supplied seed.
 */
contract Lottery is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable usdc;

    uint256 public ticketPrice;
    uint256 public currentRound;
    uint256 public roundEndTime;
    uint256 public constant ROUND_DURATION = 7 days;

    /// @notice Once a round is closed, anyone can trigger the random draw.
    ///         The owner's manual pick only unlocks after this delay.
    uint256 public constant DRAW_TIMEOUT = 1 minutes;

    /// @notice Timestamp when the current round was closed (0 if not closed).
    uint256 public closedAt;

    enum RoundStatus { Open, Closed, Drawn }
    RoundStatus public status;

    mapping(uint256 => address[]) private _participants;
    mapping(uint256 => mapping(address => uint256)) public ticketsOf;
    mapping(uint256 => uint256) public totalTickets;
    mapping(uint256 => uint256) public jackpot;
    mapping(uint256 => address) public winner;
    mapping(uint256 => uint256) public prizeAmount;
    mapping(uint256 => bool) public prizeClaimed;

    uint256 public totalWinners;
    uint256 public totalPrizesPaid;

    event RoundStarted(uint256 indexed round, uint256 ticketPrice, uint256 endTime);
    event TicketsPurchased(uint256 indexed round, address indexed buyer, uint256 quantity, uint256 totalCost, uint256 newJackpot);
    event RoundClosed(uint256 indexed round, uint256 totalTickets, uint256 jackpot);
    event WinnerDrawn(uint256 indexed round, address indexed winner, uint256 prize, uint256 totalTickets);
    event PrizeClaimed(uint256 indexed round, address indexed winner, uint256 amount);
    event TicketPriceUpdated(uint256 oldPrice, uint256 newPrice);
    event EmergencyWithdraw(address indexed token, address indexed to, uint256 amount);

    error RoundNotOpen();
    error RoundNotClosed();
    error RoundAlreadyDrawn();
    error InvalidQuantity();
    error NoTicketsSold();
    error NotWinner();
    error AlreadyClaimed();
    error ZeroAddress();
    error InvalidPrice();
    error DrawWindowNotElapsed();
    error NotParticipant();

    constructor(address usdcAddress, uint256 initialTicketPrice, address initialOwner)
        Ownable(initialOwner)
    {
        if (usdcAddress == address(0)) revert ZeroAddress();
        if (initialTicketPrice == 0) revert InvalidPrice();
        usdc = IERC20(usdcAddress);
        ticketPrice = initialTicketPrice;
        currentRound = 0;
        status = RoundStatus.Closed;
    }

    function startRound(uint256 durationSeconds) external onlyOwner {
        require(status == RoundStatus.Closed || status == RoundStatus.Drawn, "Previous round not finished");
        currentRound += 1;
        uint256 duration = durationSeconds == 0 ? ROUND_DURATION : durationSeconds;
        roundEndTime = block.timestamp + duration;
        status = RoundStatus.Open;
        emit RoundStarted(currentRound, ticketPrice, roundEndTime);
    }

    function closeRound() external onlyOwner {
        if (status != RoundStatus.Open) revert RoundNotOpen();
        status = RoundStatus.Closed;
        closedAt = block.timestamp;
        emit RoundClosed(currentRound, totalTickets[currentRound], jackpot[currentRound]);
    }

    /**
     * @notice Random draw among everyone who bought a ticket this round.
     * @dev Permissionless on purpose: the moment a round closes, any wallet
     *      (a player, a bot, the frontend) can trigger it, so the winner is
     *      picked within the 1 minute window without needing the owner.
     */
    function drawWinner(uint256 seed) external nonReentrant {
        if (status != RoundStatus.Closed) revert RoundNotClosed();
        if (winner[currentRound] != address(0)) revert RoundAlreadyDrawn();

        uint256 tickets = totalTickets[currentRound];
        if (tickets == 0) revert NoTicketsSold();

        uint256 randomIndex = uint256(keccak256(abi.encodePacked(seed, block.prevrandao, block.timestamp, currentRound, tickets))) % tickets;
        address selected = _participants[currentRound][randomIndex];

        _settle(currentRound, selected, tickets);
    }

    /**
     * @notice Fallback: if nobody triggered the random draw within
     *         DRAW_TIMEOUT (1 minute) after closing, the owner can name the
     *         winner manually. The chosen address must have bought a ticket
     *         in this round.
     */
    function drawWinnerFor(address selected) external nonReentrant onlyOwner {
        if (status != RoundStatus.Closed) revert RoundNotClosed();
        if (winner[currentRound] != address(0)) revert RoundAlreadyDrawn();
        if (block.timestamp < closedAt + DRAW_TIMEOUT) revert DrawWindowNotElapsed();
        if (selected == address(0)) revert ZeroAddress();
        if (ticketsOf[currentRound][selected] == 0) revert NotParticipant();

        uint256 tickets = totalTickets[currentRound];
        if (tickets == 0) revert NoTicketsSold();

        _settle(currentRound, selected, tickets);
    }

    function _settle(uint256 round, address selected, uint256 tickets) internal {
        winner[round] = selected;
        prizeAmount[round] = jackpot[round];
        status = RoundStatus.Drawn;
        totalWinners += 1;

        emit WinnerDrawn(round, selected, prizeAmount[round], tickets);
    }

    function setTicketPrice(uint256 newPrice) external onlyOwner {
        if (newPrice == 0) revert InvalidPrice();
        uint256 old = ticketPrice;
        ticketPrice = newPrice;
        emit TicketPriceUpdated(old, newPrice);
    }

    function buyTickets(uint256 quantity) external nonReentrant {
        if (status != RoundStatus.Open) revert RoundNotOpen();
        if (quantity == 0 || quantity > 100) revert InvalidQuantity();

        uint256 cost = quantity * ticketPrice;
        usdc.safeTransferFrom(msg.sender, address(this), cost);

        for (uint256 i = 0; i < quantity; i++) {
            _participants[currentRound].push(msg.sender);
        }
        ticketsOf[currentRound][msg.sender] += quantity;
        totalTickets[currentRound] += quantity;
        jackpot[currentRound] += cost;

        emit TicketsPurchased(currentRound, msg.sender, quantity, cost, jackpot[currentRound]);
    }

    function claimPrize(uint256 round) external nonReentrant {
        if (winner[round] != msg.sender) revert NotWinner();
        if (prizeClaimed[round]) revert AlreadyClaimed();

        uint256 amount = prizeAmount[round];
        require(amount > 0, "No prize");

        prizeClaimed[round] = true;
        totalPrizesPaid += amount;

        usdc.safeTransfer(msg.sender, amount);

        emit PrizeClaimed(round, msg.sender, amount);
    }

    function getParticipants(uint256 round) external view returns (address[] memory) {
        return _participants[round];
    }

    function getParticipantCount(uint256 round) external view returns (uint256) {
        return _participants[round].length;
    }

    function getUserTickets(uint256 round, address user) external view returns (uint256) {
        return ticketsOf[round][user];
    }

    function getRoundInfo(uint256 round) external view returns (
        RoundStatus roundStatus,
        uint256 ticketsSold,
        uint256 currentJackpot,
        address roundWinner,
        uint256 prize,
        bool claimed,
        uint256 endTime
    ) {
        RoundStatus s = (round == currentRound) ? status : (
            winner[round] != address(0) ? RoundStatus.Drawn : RoundStatus.Closed
        );
        return (
            s,
            totalTickets[round],
            jackpot[round],
            winner[round],
            prizeAmount[round],
            prizeClaimed[round],
            round == currentRound ? roundEndTime : 0
        );
    }

    function getLotteryState() external view returns (
        uint256 round,
        RoundStatus currentStatus,
        uint256 price,
        uint256 ticketsSold,
        uint256 currentJackpot,
        uint256 endTime,
        uint256 winnersCount
    ) {
        return (
            currentRound,
            status,
            ticketPrice,
            totalTickets[currentRound],
            jackpot[currentRound],
            roundEndTime,
            totalWinners
        );
    }

    function emergencyWithdraw(address token, address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        IERC20(token).safeTransfer(to, amount);
        emit EmergencyWithdraw(token, to, amount);
    }
}
