const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ProductAuthenticity - Registration and Access Control", function () {
    let tracker;
    let admin, manufacturer, retailer, customer;

    beforeEach(async function () {
        [admin, manufacturer, retailer, customer] = await ethers.getSigners();
        const ProductAuthenticity = await ethers.getContractFactory("contracts/ProductAuthenticity_Optimized.sol:ProductAuthenticity", admin);
        tracker = await ProductAuthenticity.deploy();
        await tracker.waitForDeployment();
    });

    it("Should allow the admin to add a manufacturer", async function () {
        await tracker.connect(admin).addManufacturer(manufacturer.address);
        expect(await tracker.isManufacturer(manufacturer.address)).to.equal(true);
    });

    it("Should revert when a non-admin tries to add a manufacturer", async function () {
        await expect(tracker.connect(customer).addManufacturer(manufacturer.address))
            .to.be.revertedWithCustomError(tracker, "NotAdmin");
    });

    it("Should revert when adding a manufacturer with a zero address", async function () {
        await expect(tracker.connect(admin).addManufacturer(ethers.ZeroAddress))
            .to.be.revertedWithCustomError(tracker, "ZeroAddress");
    });

    it("Should allow the admin to remove a manufacturer", async function () {
        await tracker.connect(admin).addManufacturer(manufacturer.address);
        await tracker.connect(admin).removeManufacturer(manufacturer.address);
        expect(await tracker.isManufacturer(manufacturer.address)).to.equal(false);
    });

    it("Should allow the admin to add a retailer", async function () {
        await tracker.connect(admin).addRetailer(retailer.address);
        expect(await tracker.isRetailer(retailer.address)).to.equal(true);
    });

    it("Should allow the admin to remove a retailer", async function () {
        await tracker.connect(admin).addRetailer(retailer.address);
        await tracker.connect(admin).removeRetailer(retailer.address);
        expect(await tracker.isRetailer(retailer.address)).to.equal(false);
    });

    it("Should allow an approved manufacturer to register a product", async function () {
        await tracker.connect(admin).addManufacturer(manufacturer.address);
        await tracker.connect(manufacturer).registerProduct("SN001", "QmTestCID");
        const id = await tracker.getProductId(manufacturer.address, "SN001");
        const product = await tracker.connect(customer).verifyProduct(id);
        expect(product.currentHolder).to.equal(manufacturer.address);
        expect(product.status).to.equal(1n);
    });

    it("Should revert when a non-manufacturer tries to register a product", async function () {
        await expect(tracker.connect(customer).registerProduct("SN002", "QmTestCID"))
            .to.be.revertedWithCustomError(tracker, "NotManufacturer");
    });

    it("Should revert when registering a duplicate product", async function () {
        await tracker.connect(admin).addManufacturer(manufacturer.address);
        await tracker.connect(manufacturer).registerProduct("SN003", "QmTestCID");
        await expect(tracker.connect(manufacturer).registerProduct("SN003", "QmTestCID"))
            .to.be.revertedWithCustomError(tracker, "ProductAlreadyExists");
    });

        it("Should prevent a manufacturer from becoming a retailer", async function () {
        await tracker.connect(admin).addManufacturer(manufacturer.address);
        await expect(tracker.connect(admin).addRetailer(manufacturer.address))
            .to.be.revertedWithCustomError(tracker, "AlreadyManufacturer");
    });

       it("Should reject an empty serial number", async function () {
        await tracker.connect(admin).addManufacturer(manufacturer.address);
        await expect(tracker.connect(manufacturer).registerProduct("", "QmTestCID"))
            .to.be.revertedWithCustomError(tracker, "EmptySerial");
    }); 
});