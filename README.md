# CYB433 Group 13 – Product Authenticity Tracker

Ethereum smart contract that proves luxury items are genuine from the factory to the customer.
Course: CYB433 Blockchain Technologies, Taibah University (Section F3).

## Group members

| Name | Student ID | Responsibility |
| --- | --- | --- |
| Layan Adnan Alsaedi | 4450655 |Solution design & Architecture + smart contract develepment & Access control |
| Susan Sultan Alhusinee | 4552686 |Follow-up throughout & Final report |
| Rahaf Rashed Al-Elwi | 4453608 |Vulnerability Scanning |
| Heba Al-Enazi | 4453467 |Vulnerability Scanning |
| Lama Ali Al-Owaydhi | 4454921 |Solution design & Architecture + smart contract develepment & Access control |
| Sulafah Almohammadi | 4556670 |Hardhat unit testing |
| Reham Al-Subhi | 4456352 |Hardhat unit testing |
| Layan Al-Amri | 4456855 |Sepolia deployment & Verification |

## Deployment (Ethereum Sepolia)

- Contract address: `0x13FacdD5d9fCBAedd07FA5cF2077588f9a5e1a51`
- Etherscan (verified, Exact Match): https://sepolia.etherscan.io/address/0x13FacdD5d9fCBAedd07FA5cF2077588f9a5e1a51#code
- Deployed source: `contracts/ProductAuthenticity_Optimized.sol`

## Project layout

```
contracts/   ProductAuthenticity.sol (baseline for the gas report)
             ProductAuthenticity_Optimized.sol (deployed version)
test/        Mocha/Chai tests (27 tests)
scripts/     deploy.js, interact.js
audit/       slither-initial.txt, slither-final.txt, slither-optimized.txt
gas/         gas-before.txt, gas-after.txt
```

## How to run

Needs Node.js 18 or newer.

```bash
npm install
npm test                          # 27 unit tests on the local Hardhat network
npm run coverage                  # line coverage 100%
REPORT_GAS=true npx hardhat test  # gas report
slither . --filter-paths 'contracts/ProductAuthenticity\.sol'   # static analysis of the deployed file
```

To deploy and verify, copy `.env.example` to `.env`, fill in the three values, then:

```bash
npx hardhat run scripts/deploy.js --network sepolia
npx hardhat verify --network sepolia <ADDRESS>
```

`.env` is listed in `.gitignore`. No private key or API key is stored in this repository.

## Roles

- **Admin** (deployer): approves and removes manufacturers and retailers.
- **Manufacturer**: registers and revokes its own products.
- **Retailer**: receives products and sells them to customers.
- **Customer**: any other wallet. Can verify, receive, resell and report stolen products.

Every hand-over needs two steps (the holder starts it, the receiver accepts it within 7 days).
A product reported stolen is frozen. Removing a manufacturer freezes all of its products.
