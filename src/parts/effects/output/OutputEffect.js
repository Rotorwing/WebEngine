class OutputEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['outputEffectShader']);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
                depthReadOnly: true,
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthClearValue: 1,
            //     depthLoadOp: 'clear',
            //     depthStoreOp: 'store',
            // },
        };
    }

    setup(sourceTexture){
        const device = this._engine.device;

        this.bindTextureView(0, sourceTexture.view);

        this._build();
    }

    onRender(engine){
        super.onRender(engine);

        const colorTexture = engine._context.getCurrentTexture();
        this.renderDescriptor.colorAttachments[0].view = colorTexture.createView();

    }
}