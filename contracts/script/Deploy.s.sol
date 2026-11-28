// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/Lottery.sol";
import "../src/MockUSDC.sol";

/**
 * Local Anvil:
 *   anvil --host 0.0.0.0 --port 8546
 *   forge script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8546 --broadcast -vvvv
 *
 * Sepolia:
 *   forge script script/Deploy.s.sol:Deploy --rpc-url $SEPOLIA_RPC_URL --broadcast --verify -vvvv
 *
 * Env (.env):
 *   PRIVATE_KEY=
 *   SEPOLIA_RPC_URL=
 *   ETHERSCAN_API_KEY=
 *   USDC_ADDRESS=   (required on Sepolia)
 *   TICKET_PRICE=10000000  (optional, 10 USDC)
 */
contract Deploy is Script {
    // Official Circle USDC on Sepolia – verify at developers.circle.com
    address constant SEPOLIA_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        uint256 ticketPrice = vm.envOr("TICKET_PRICE", uint256(10 * 1e6));
        uint256 chainId = block.chainid;
        address usdcAddress;

        vm.startBroadcast(deployerPrivateKey);

        if (chainId == 31337) {
            MockUSDC mock = new MockUSDC();
            usdcAddress = address(mock);
            console.log("MockUSDC deployed at:", usdcAddress);
            mock.mint(deployer, 100_000 * 1e6);
        } else if (chainId == 11155111) {
            usdcAddress = vm.envOr("USDC_ADDRESS", SEPOLIA_USDC);
            require(usdcAddress != address(0), "USDC_ADDRESS required on Sepolia");
            console.log("Using Sepolia USDC at:", usdcAddress);
        } else {
            usdcAddress = vm.envAddress("USDC_ADDRESS");
            require(usdcAddress != address(0), "USDC_ADDRESS required");
        }

        Lottery lottery = new Lottery(usdcAddress, ticketPrice, deployer);
        console.log("Lottery deployed at:", address(lottery));
        console.log("Owner:", deployer);
        console.log("Ticket price (raw):", ticketPrice);
        console.log("Chain ID:", chainId);

        if (chainId == 31337) {
            lottery.startRound(7 days);
            console.log("First round started. Ends at:", lottery.roundEndTime());
        }

        vm.stopBroadcast();

        string memory json = string.concat(
            '{\n',
            '  "lottery": "', vm.toString(address(lottery)), '",\n',
            '  "usdc": "', vm.toString(usdcAddress), '",\n',
            '  "chainId": ', vm.toString(chainId), ',\n',
            '  "ticketPrice": "', vm.toString(ticketPrice), '",\n',
            '  "deployer": "', vm.toString(deployer), '"\n',
            '}'
        );
        vm.writeFile("deployments/latest.json", json);
        console.log("Deployment info written to deployments/latest.json");
    }
}
