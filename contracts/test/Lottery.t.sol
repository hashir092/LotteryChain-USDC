// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/Lottery.sol";
import "../src/MockUSDC.sol";

contract LotteryTest is Test {
    Lottery public lottery;
    MockUSDC public usdc;

    address public owner = address(0x1);
    address public alice = address(0x2);
    address public bob = address(0x3);
    address public charlie = address(0x4);

    uint256 public constant TICKET_PRICE = 10 * 1e6;

    function setUp() public {
        vm.startPrank(owner);
        usdc = new MockUSDC();
        lottery = new Lottery(address(usdc), TICKET_PRICE, owner);
        usdc.mint(alice, 1_000 * 1e6);
        usdc.mint(bob, 1_000 * 1e6);
        usdc.mint(charlie, 1_000 * 1e6);
        vm.stopPrank();
    }

    function _approveAndBuy(address user, uint256 qty) internal {
        vm.startPrank(user);
        usdc.approve(address(lottery), qty * TICKET_PRICE);
        lottery.buyTickets(qty);
        vm.stopPrank();
    }

    function test_InitialState() public view {
        assertEq(lottery.currentRound(), 0);
        assertEq(uint256(lottery.status()), uint256(Lottery.RoundStatus.Closed));
        assertEq(lottery.ticketPrice(), TICKET_PRICE);
        assertEq(address(lottery.usdc()), address(usdc));
        assertEq(lottery.owner(), owner);
    }

    function test_StartRound() public {
        vm.prank(owner);
        lottery.startRound(1 days);
        assertEq(lottery.currentRound(), 1);
        assertEq(uint256(lottery.status()), uint256(Lottery.RoundStatus.Open));
        assertGt(lottery.roundEndTime(), block.timestamp);
    }

    function test_BuyTickets() public {
        vm.prank(owner);
        lottery.startRound(1 days);
        _approveAndBuy(alice, 3);
        assertEq(lottery.ticketsOf(1, alice), 3);
        assertEq(lottery.totalTickets(1), 3);
        assertEq(lottery.jackpot(1), 3 * TICKET_PRICE);
        assertEq(usdc.balanceOf(address(lottery)), 3 * TICKET_PRICE);
    }

    function test_BuyTickets_RevertWhenNotOpen() public {
        vm.startPrank(alice);
        usdc.approve(address(lottery), TICKET_PRICE);
        vm.expectRevert(Lottery.RoundNotOpen.selector);
        lottery.buyTickets(1);
        vm.stopPrank();
    }

    function test_BuyTickets_RevertZeroQuantity() public {
        vm.prank(owner);
        lottery.startRound(0);
        vm.startPrank(alice);
        usdc.approve(address(lottery), TICKET_PRICE);
        vm.expectRevert(Lottery.InvalidQuantity.selector);
        lottery.buyTickets(0);
        vm.stopPrank();
    }

    function test_FullFlow_DrawAndClaim() public {
        vm.prank(owner);
        lottery.startRound(1 hours);
        _approveAndBuy(alice, 5);
        _approveAndBuy(bob, 3);
        _approveAndBuy(charlie, 2);
        assertEq(lottery.totalTickets(1), 10);
        assertEq(lottery.jackpot(1), 10 * TICKET_PRICE);

        vm.prank(owner);
        lottery.closeRound();
        assertEq(uint256(lottery.status()), uint256(Lottery.RoundStatus.Closed));

        vm.prank(owner);
        lottery.drawWinner(42);

        address w = lottery.winner(1);
        assertTrue(w == alice || w == bob || w == charlie);
        assertEq(lottery.prizeAmount(1), 10 * TICKET_PRICE);
        assertEq(uint256(lottery.status()), uint256(Lottery.RoundStatus.Drawn));
        assertEq(lottery.totalWinners(), 1);

        uint256 winnerBalBefore = usdc.balanceOf(w);
        vm.prank(w);
        lottery.claimPrize(1);
        assertEq(usdc.balanceOf(w), winnerBalBefore + 10 * TICKET_PRICE);
        assertTrue(lottery.prizeClaimed(1));
        assertEq(lottery.totalPrizesPaid(), 10 * TICKET_PRICE);
    }

    function test_Claim_RevertNotWinner() public {
        vm.prank(owner);
        lottery.startRound(0);
        _approveAndBuy(alice, 1);
        vm.prank(owner);
        lottery.closeRound();
        vm.prank(owner);
        lottery.drawWinner(123);
        vm.prank(bob);
        vm.expectRevert(Lottery.NotWinner.selector);
        lottery.claimPrize(1);
    }

    function test_Claim_RevertAlreadyClaimed() public {
        vm.prank(owner);
        lottery.startRound(0);
        _approveAndBuy(alice, 1);
        vm.prank(owner);
        lottery.closeRound();
        vm.prank(owner);
        lottery.drawWinner(999);
        address w = lottery.winner(1);
        vm.prank(w);
        lottery.claimPrize(1);
        vm.prank(w);
        vm.expectRevert(Lottery.AlreadyClaimed.selector);
        lottery.claimPrize(1);
    }

    function test_SetTicketPrice() public {
        vm.prank(owner);
        lottery.setTicketPrice(25 * 1e6);
        assertEq(lottery.ticketPrice(), 25 * 1e6);
    }

    function test_OnlyOwner() public {
        vm.prank(alice);
        vm.expectRevert("Ownable: caller is not the owner");
        lottery.startRound(0);
        vm.prank(alice);
        vm.expectRevert("Ownable: caller is not the owner");
        lottery.setTicketPrice(1);
    }

    function test_GetLotteryState() public {
        vm.prank(owner);
        lottery.startRound(2 days);
        _approveAndBuy(alice, 2);
        (
            uint256 round,
            Lottery.RoundStatus s,
            uint256 price,
            uint256 tickets,
            uint256 jack,
            uint256 endTime,
            uint256 winners
        ) = lottery.getLotteryState();
        assertEq(round, 1);
        assertEq(uint256(s), uint256(Lottery.RoundStatus.Open));
        assertEq(price, TICKET_PRICE);
        assertEq(tickets, 2);
        assertEq(jack, 2 * TICKET_PRICE);
        assertGt(endTime, block.timestamp);
        assertEq(winners, 0);
    }

    function _closeRoundWithTickets(uint256 qty) internal {
        vm.prank(owner);
        lottery.startRound(1 hours);
        _approveAndBuy(alice, qty);
        vm.prank(owner);
        lottery.closeRound();
    }

    function test_DrawWinner_IsPermissionless() public {
        _closeRoundWithTickets(3);
        assertEq(lottery.closedAt(), block.timestamp);

        // bob owns no tickets and is not the owner — anyone may trigger the draw
        vm.prank(bob);
        lottery.drawWinner(12345);

        assertEq(lottery.winner(1), alice);
        assertEq(uint256(lottery.status()), uint256(Lottery.RoundStatus.Drawn));
    }

    function test_ManualWinner_RevertBeforeOneMinute() public {
        _closeRoundWithTickets(3);
        vm.warp(block.timestamp + 59);

        vm.prank(owner);
        vm.expectRevert(Lottery.DrawWindowNotElapsed.selector);
        lottery.drawWinnerFor(alice);
    }

    function test_ManualWinner_RevertNotParticipant() public {
        _closeRoundWithTickets(3);
        vm.warp(block.timestamp + 61);

        vm.prank(owner);
        vm.expectRevert(Lottery.NotParticipant.selector);
        lottery.drawWinnerFor(bob);
    }

    function test_ManualWinner_AfterOneMinute() public {
        vm.prank(owner);
        lottery.startRound(1 hours);
        _approveAndBuy(alice, 2);
        _approveAndBuy(bob, 1);
        vm.prank(owner);
        lottery.closeRound();

        vm.warp(block.timestamp + 61);
        vm.prank(owner);
        lottery.drawWinnerFor(bob);

        assertEq(lottery.winner(1), bob);
        assertEq(lottery.prizeAmount(1), 3 * TICKET_PRICE);
        assertEq(uint256(lottery.status()), uint256(Lottery.RoundStatus.Drawn));

        // random draw is no longer possible once settled
        vm.prank(alice);
        vm.expectRevert(Lottery.RoundNotClosed.selector);
        lottery.drawWinner(1);
    }

    function test_ManualWinner_OnlyOwner() public {
        _closeRoundWithTickets(1);
        vm.warp(block.timestamp + 61);

        vm.prank(alice);
        vm.expectRevert("Ownable: caller is not the owner");
        lottery.drawWinnerFor(alice);
    }

    function test_MultipleRounds() public {
        vm.prank(owner);
        lottery.startRound(0);
        _approveAndBuy(alice, 1);
        vm.prank(owner);
        lottery.closeRound();
        vm.prank(owner);
        lottery.drawWinner(1);
        address w1 = lottery.winner(1);
        vm.prank(w1);
        lottery.claimPrize(1);

        vm.prank(owner);
        lottery.startRound(0);
        _approveAndBuy(bob, 4);
        assertEq(lottery.currentRound(), 2);
        assertEq(lottery.totalTickets(2), 4);
        assertEq(lottery.jackpot(2), 4 * TICKET_PRICE);
    }
}
